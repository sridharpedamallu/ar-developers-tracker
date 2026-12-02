import { v4 as uuidv4 } from 'uuid';
import { Project } from '../../database/models/project.model';
import { Resource } from '../../database/models/resource.model';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { storageService } from '../../common/storage.service';

export interface ResourceUpsertInput {
  title: string;
  category: string;
  documentDate: string;
  versionRef?: string | null;
  notes?: string | null;
}

function serializeResource(r: Resource) {
  return {
    uuid: r.uuid,
    title: r.title,
    category: r.category,
    documentDate: r.documentDate,
    versionRef: r.versionRef,
    notes: r.notes,
    originalName: r.originalName,
    mimeType: r.mimeType,
    fileSize: Number(r.fileSize)
  };
}

export class ResourcesService {
  private static async findProjectOrThrow(projectUuid: string): Promise<Project> {
    const project = await Project.findOne({ where: { uuid: projectUuid } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    return project;
  }

  static async listByProject(
    projectUuid: string,
    filters: { search?: string; category?: string; sort?: 'newest' | 'oldest' | 'title' }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const allRows = await Resource.findAll({
      where: { projectId: project.id },
      order: [
        ['documentDate', 'DESC'],
        ['id', 'DESC']
      ]
    });

    const totalSizeBytes = allRows.reduce((acc, r) => acc + Number(r.fileSize || 0), 0);
    const categoryCount = new Set(allRows.map((r) => r.category)).size;
    const latestDate = allRows[0]?.documentDate ?? null;

    const q = filters.search?.trim().toLowerCase() ?? '';
    const filtered = allRows
      .filter(
        (r) =>
          (!filters.category || r.category === filters.category) &&
          (!q ||
            [r.title, r.versionRef ?? '', r.notes ?? '', r.originalName, r.category]
              .join(' ')
              .toLowerCase()
              .includes(q))
      )
      .map(serializeResource);

    filtered.sort((a, b) => {
      if (filters.sort === 'oldest') return a.documentDate.localeCompare(b.documentDate);
      if (filters.sort === 'title') return a.title.localeCompare(b.title);
      return b.documentDate.localeCompare(a.documentDate);
    });

    return {
      resources: filtered,
      kpis: {
        totalCount: allRows.length,
        categoryCount,
        totalSizeBytes,
        latestDate
      }
    };
  }

  static async create(
    projectUuid: string,
    input: ResourceUpsertInput,
    file: Express.Multer.File,
    actor: { userId?: number; ip?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const stored = await storageService.putObject(`resources/${project.uuid}`, file.originalname, file.buffer);

    try {
      const resource = await Resource.create({
        uuid: uuidv4(),
        projectId: project.id,
        title: input.title.trim(),
        category: input.category,
        documentDate: input.documentDate,
        versionRef: input.versionRef?.trim() || null,
        notes: input.notes?.trim() || null,
        originalName: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        fileSize: file.size,
        storageProvider: stored.provider,
        storageKey: stored.storageKey,
        uploadedBy: actor.userId ?? null
      });

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'resource',
        entityId: resource.uuid,
        action: 'CREATE',
        after: { title: resource.title, category: resource.category, file: resource.originalName },
        ipAddress: actor.ip
      });

      return serializeResource(resource);
    } catch (err) {
      await storageService.deleteObject(stored.storageKey);
      throw err;
    }
  }

  static async update(
    projectUuid: string,
    resourceUuid: string,
    input: Partial<ResourceUpsertInput>,
    replacementFile: Express.Multer.File | undefined,
    actor: { userId?: number; ip?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const resource = await Resource.findOne({ where: { uuid: resourceUuid, projectId: project.id } });
    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource document not found');

    let oldStorageKey: string | null = null;
    let newStorageKey: string | null = null;

    try {
      if (replacementFile) {
        const stored = await storageService.putObject(
          `resources/${project.uuid}`,
          replacementFile.originalname,
          replacementFile.buffer
        );
        newStorageKey = stored.storageKey;
        oldStorageKey = resource.storageKey;

        resource.originalName = replacementFile.originalname;
        resource.mimeType = replacementFile.mimetype || 'application/octet-stream';
        resource.fileSize = replacementFile.size;
        resource.storageProvider = stored.provider;
        resource.storageKey = stored.storageKey;
      }

      if (input.title !== undefined) resource.title = input.title.trim();
      if (input.category !== undefined) resource.category = input.category;
      if (input.documentDate !== undefined) resource.documentDate = input.documentDate;
      if (input.versionRef !== undefined) resource.versionRef = input.versionRef?.trim() || null;
      if (input.notes !== undefined) resource.notes = input.notes?.trim() || null;

      await resource.save();

      if (oldStorageKey) {
        await storageService.deleteObject(oldStorageKey);
      }

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'resource',
        entityId: resource.uuid,
        action: 'UPDATE',
        after: { title: resource.title, category: resource.category, file: resource.originalName },
        ipAddress: actor.ip
      });

      return serializeResource(resource);
    } catch (err) {
      if (newStorageKey) await storageService.deleteObject(newStorageKey);
      throw err;
    }
  }

  static async getFileForStream(projectUuid: string, resourceUuid: string) {
    const project = await this.findProjectOrThrow(projectUuid);
    const resource = await Resource.findOne({ where: { uuid: resourceUuid, projectId: project.id } });
    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource document not found');

    const { fullPath } = await storageService.getObjectStream(resource.storageKey);
    return {
      fullPath,
      originalName: resource.originalName,
      mimeType: resource.mimeType
    };
  }

  static async softDelete(projectUuid: string, resourceUuid: string, actor: { userId?: number; ip?: string }) {
    const project = await this.findProjectOrThrow(projectUuid);
    const resource = await Resource.findOne({ where: { uuid: resourceUuid, projectId: project.id } });
    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource document not found');

    const storageKey = resource.storageKey;
    await resource.destroy();
    await storageService.deleteObject(storageKey);

    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'resource',
      entityId: resource.uuid,
      action: 'DELETE',
      before: { title: resource.title, file: resource.originalName },
      ipAddress: actor.ip
    });
  }
}