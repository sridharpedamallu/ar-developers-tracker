import { v4 as uuidv4 } from 'uuid';
import { sequelize } from '../../database/connection';
import { Project, ProjectBudget } from '../../database/models/project.model';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { OVERALL_BUDGET_KEY, ProjectStatus } from '../../common/constants';

export interface ProjectCreateInput {
  code?: string;
  name: string;
  location?: string | null;
  phase?: string | null;
  description?: string | null;
  status: ProjectStatus;
  startDate?: string | null;
  expectedCompletionDate?: string | null;
  actualCompletionDate?: string | null;
  notes?: string | null;
  monthlyBudget?: number;
}

export type ProjectUpdateInput = Partial<ProjectCreateInput>;

function formatBudgets(budgets: ProjectBudget[] = []) {
  let monthlyBudget = 0;
  const categoryBudgets: Record<string, number> = {};

  for (const b of budgets) {
    const val = Number(b.monthlyLimit || 0);
    if (b.category === OVERALL_BUDGET_KEY) {
      monthlyBudget = val;
    } else if (val > 0) {
      categoryBudgets[b.category] = val;
    }
  }
  return { monthlyBudget, categoryBudgets };
}

function serializeProject(p: Project) {
  const { monthlyBudget, categoryBudgets } = formatBudgets(p.budgets);
  return {
    uuid: p.uuid,
    code: p.code,
    name: p.name,
    location: p.location,
    phase: p.phase,
    description: p.description,
    status: p.status,
    startDate: p.startDate,
    expectedCompletionDate: p.expectedCompletionDate,
    actualCompletionDate: p.actualCompletionDate,
    notes: p.notes,
    monthlyBudget,
    categoryBudgets
  };
}

export class ProjectsService {
  static async listAll() {
    const rows = await Project.findAll({
      include: [{ model: ProjectBudget, as: 'budgets' }],
      order: [['id', 'ASC']]
    });

    const serialized = rows.map(serializeProject);
    const ongoingAndUpcoming = serialized.filter((p) => p.status !== 'Completed');
    const completed = serialized.filter((p) => p.status === 'Completed');

    return {
      projects: serialized,
      ongoingAndUpcoming,
      completed,
      counts: {
        total: serialized.length,
        ongoingAndUpcoming: ongoingAndUpcoming.length,
        completed: completed.length
      }
    };
  }

  static async getByUuid(uuid: string) {
    const project = await Project.findOne({
      where: { uuid },
      include: [{ model: ProjectBudget, as: 'budgets' }]
    });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
    return serializeProject(project);
  }

  static async create(input: ProjectCreateInput, actor: { userId?: number; ip?: string }) {
    return sequelize.transaction(async (t) => {
      let code = input.code?.trim().toUpperCase();
      if (!code) {
        const count = await Project.count({ paranoid: false, transaction: t });
        code = `ARD-${String(count + 1).padStart(3, '0')}`;
      } else {
        const dup = await Project.findOne({ where: { code }, paranoid: false, transaction: t });
        if (dup) {
          throw new AppError(409, 'DUPLICATE_PROJECT_CODE', `Project code "${code}" is already in use`);
        }
      }

      const project = await Project.create(
        {
          uuid: uuidv4(),
          code,
          name: input.name.trim(),
          location: input.location?.trim() || null,
          phase: input.phase?.trim() || null,
          description: input.description?.trim() || null,
          status: input.status,
          startDate: input.startDate || null,
          expectedCompletionDate: input.expectedCompletionDate || null,
          actualCompletionDate: input.actualCompletionDate || null,
          notes: input.notes?.trim() || null,
          createdBy: actor.userId ?? null
        },
        { transaction: t }
      );

      if (input.monthlyBudget !== undefined && input.monthlyBudget >= 0) {
        await ProjectBudget.create(
          {
            projectId: project.id,
            category: OVERALL_BUDGET_KEY,
            monthlyLimit: input.monthlyBudget
          },
          { transaction: t }
        );
      }

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'project',
        entityId: project.uuid,
        action: 'CREATE',
        after: { code: project.code, name: project.name, status: project.status },
        ipAddress: actor.ip
      });

      const reloaded = await Project.findByPk(project.id, {
        include: [{ model: ProjectBudget, as: 'budgets' }],
        transaction: t
      });
      return serializeProject(reloaded!);
    });
  }

  static async update(uuid: string, input: ProjectUpdateInput, actor: { userId?: number; ip?: string }) {
    return sequelize.transaction(async (t) => {
      const project = await Project.findOne({ where: { uuid }, transaction: t });
      if (!project) {
        throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
      }

      const before = {
        code: project.code,
        name: project.name,
        location: project.location,
        status: project.status
      };

      if (input.code !== undefined && input.code.trim().toUpperCase() !== project.code) {
        const nextCode = input.code.trim().toUpperCase();
        const dup = await Project.findOne({ where: { code: nextCode }, paranoid: false, transaction: t });
        if (dup) {
          throw new AppError(409, 'DUPLICATE_PROJECT_CODE', `Project code "${nextCode}" is already in use`);
        }
        project.code = nextCode;
      }

      if (input.name !== undefined) project.name = input.name.trim();
      if (input.location !== undefined) project.location = input.location?.trim() || null;
      if (input.phase !== undefined) project.phase = input.phase?.trim() || null;
      if (input.description !== undefined) project.description = input.description?.trim() || null;
      if (input.status !== undefined) project.status = input.status;
      if (input.startDate !== undefined) project.startDate = input.startDate || null;
      if (input.expectedCompletionDate !== undefined) project.expectedCompletionDate = input.expectedCompletionDate || null;
      if (input.actualCompletionDate !== undefined) project.actualCompletionDate = input.actualCompletionDate || null;
      if (input.notes !== undefined) project.notes = input.notes?.trim() || null;

      await project.save({ transaction: t });

      if (input.monthlyBudget !== undefined) {
        await ProjectBudget.upsert(
          {
            projectId: project.id,
            category: OVERALL_BUDGET_KEY,
            monthlyLimit: Math.max(0, input.monthlyBudget)
          },
          { transaction: t }
        );
      }

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'project',
        entityId: project.uuid,
        action: 'UPDATE',
        before,
        after: { code: project.code, name: project.name, location: project.location, status: project.status },
        ipAddress: actor.ip
      });

      const reloaded = await Project.findByPk(project.id, {
        include: [{ model: ProjectBudget, as: 'budgets' }],
        transaction: t
      });
      return serializeProject(reloaded!);
    });
  }

  static async updateStatus(uuid: string, status: ProjectStatus, actor: { userId?: number; ip?: string }) {
    const project = await Project.findOne({ where: { uuid } });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
    const prev = project.status;
    project.status = status;
    if (status === 'Completed' && !project.actualCompletionDate) {
      project.actualCompletionDate = new Date().toISOString().slice(0, 10);
    }
    await project.save();

    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'project',
      entityId: project.uuid,
      action: 'STATUS_CHANGE',
      before: { status: prev },
      after: { status },
      ipAddress: actor.ip
    });

    return this.getByUuid(uuid);
  }

  static async upsertBudgets(
    uuid: string,
    payload: { monthlyBudget?: number; categoryBudgets?: Record<string, number> },
    actor: { userId?: number; ip?: string }
  ) {
    return sequelize.transaction(async (t) => {
      const project = await Project.findOne({ where: { uuid }, transaction: t });
      if (!project) {
        throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
      }

      if (payload.monthlyBudget !== undefined) {
        await ProjectBudget.upsert(
          {
            projectId: project.id,
            category: OVERALL_BUDGET_KEY,
            monthlyLimit: Math.max(0, payload.monthlyBudget)
          },
          { transaction: t }
        );
      }

      if (payload.categoryBudgets !== undefined) {
        for (const [cat, limit] of Object.entries(payload.categoryBudgets)) {
          await ProjectBudget.upsert(
            {
              projectId: project.id,
              category: cat,
              monthlyLimit: Math.max(0, Number(limit) || 0)
            },
            { transaction: t }
          );
        }
      }

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'project_budget',
        entityId: project.uuid,
        action: 'UPDATE',
        after: payload,
        ipAddress: actor.ip
      });

      const reloaded = await Project.findByPk(project.id, {
        include: [{ model: ProjectBudget, as: 'budgets' }],
        transaction: t
      });
      return serializeProject(reloaded!);
    });
  }

  static async softDelete(uuid: string, actor: { userId?: number; ip?: string }) {
    const activeCount = await Project.count();
    if (activeCount <= 1) {
      throw new AppError(400, 'LAST_PROJECT_PROTECTED', 'At least one project must remain in the portfolio');
    }

    const project = await Project.findOne({ where: { uuid } });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }

    await project.destroy();
    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'project',
      entityId: project.uuid,
      action: 'DELETE',
      before: { code: project.code, name: project.name },
      ipAddress: actor.ip
    });
  }
}