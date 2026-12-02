import AdmZip from 'adm-zip';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { sequelize } from '../../database/connection';
import { Project, ProjectBudget } from '../../database/models/project.model';
import { Vendor } from '../../database/models/vendor.model';
import { Expense, ExpenseAttachment } from '../../database/models/expense.model';
import { Enquiry, EnquiryFollowUp } from '../../database/models/enquiry.model';
import { Resource } from '../../database/models/resource.model';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { storageService } from '../../common/storage.service';
import { OVERALL_BUDGET_KEY } from '../../common/constants';
// import type { Archiver, ArchiverOptions } from 'archiver';

// eslint-disable-next-line @typescript-eslint/no-require-imports
// const archiver = require('archiver') as typeof import('archiver');

// const rawArchiver = require('archiver') as { default?: (format: 'zip' | 'tar', options?: ArchiverOptions) => Archiver } | ((format: 'zip' | 'tar', options?: ArchiverOptions) => Archiver);
// const archiver = typeof rawArchiver === 'function' ? rawArchiver : rawArchiver.default!;

const backupEnvelopeSchema = z.object({
  app: z.enum(['AR Developers', 'BuildLedger']),
  version: z.number().int().min(1),
  exportedAt: z.string(),
  data: z.object({
    projects: z.array(z.record(z.string(), z.unknown())).min(1),
    projectBudgets: z.array(z.record(z.string(), z.unknown())).optional(),
    projectSettings: z.record(z.string(), z.unknown()).optional(),
    vendors: z.array(z.record(z.string(), z.unknown())).default([]),
    expenses: z.array(z.record(z.string(), z.unknown())).default([]),
    enquiries: z.array(z.record(z.string(), z.unknown())).default([]),
    enquiryFollowUps: z.array(z.record(z.string(), z.unknown())).default([]),
    resources: z.array(z.record(z.string(), z.unknown())).default([])
  })
});

export interface RestorePreviewSummary {
  format: 'zip' | 'legacy-json';
  exportedAt: string;
  projectsCount: number;
  expensesCount: number;
  attachmentsCount: number;
  enquiriesCount: number;
  vendorsCount: number;
  resourcesCount: number;
}

export class SystemService {
  static async streamFullZipBackup(
    destination: NodeJS.WritableStream,
    actor: { userId?: number; ip?: string }
  ): Promise<void> {
    const [projects, budgets, vendors, expenses, attachments, enquiries, followUps, resources] = await Promise.all([
      Project.findAll({ order: [['id', 'ASC']] }),
      ProjectBudget.findAll({ order: [['id', 'ASC']] }),
      Vendor.findAll({ order: [['id', 'ASC']] }),
      Expense.findAll({ order: [['id', 'ASC']] }),
      ExpenseAttachment.findAll({ order: [['id', 'ASC']] }),
      Enquiry.findAll({ order: [['id', 'ASC']] }),
      EnquiryFollowUp.findAll({ order: [['id', 'ASC']] }),
      Resource.findAll({ order: [['id', 'ASC']] })
    ]);

    const projectIdToUuid = new Map(projects.map((p) => [p.id, p.uuid]));
    const vendorIdToUuid = new Map(vendors.map((v) => [v.id, v.uuid]));
    const expenseIdToUuid = new Map(expenses.map((e) => [e.id, e.uuid]));
    const enquiryIdToUuid = new Map(enquiries.map((q) => [q.id, q.uuid]));

    const zip = new AdmZip();

    const attachmentEntries: Array<Record<string, unknown>> = [];
    for (const att of attachments) {
      const zipPath = `attachments/${att.uuid}_${att.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      try {
        const { fullPath } = await storageService.getObjectStream(att.storageKey);
        zip.addLocalFile(fullPath, 'attachments', `${att.uuid}_${att.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
        attachmentEntries.push({
          uuid: att.uuid,
          expenseUuid: expenseIdToUuid.get(att.expenseId) ?? null,
          originalName: att.originalName,
          mimeType: att.mimeType,
          fileSize: Number(att.fileSize),
          zipPath
        });
      } catch {
        attachmentEntries.push({
          uuid: att.uuid,
          expenseUuid: expenseIdToUuid.get(att.expenseId) ?? null,
          originalName: att.originalName,
          mimeType: att.mimeType,
          fileSize: Number(att.fileSize),
          missing: true
        });
      }
    }

    const resourceEntries: Array<Record<string, unknown>> = [];
    for (const res of resources) {
      const safeFileName = `${res.uuid}_${res.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const zipPath = `resources/${safeFileName}`;
      let missing = false;
      try {
        const { fullPath } = await storageService.getObjectStream(res.storageKey);
        zip.addLocalFile(fullPath, 'resources', safeFileName);
      } catch {
        missing = true;
      }
      resourceEntries.push({
        uuid: res.uuid,
        projectUuid: projectIdToUuid.get(res.projectId) ?? null,
        title: res.title,
        category: res.category,
        documentDate: res.documentDate,
        versionRef: res.versionRef,
        notes: res.notes,
        originalName: res.originalName,
        mimeType: res.mimeType,
        fileSize: Number(res.fileSize),
        zipPath: missing ? null : zipPath,
        missing
      });
    }

    const manifest = {
      app: 'AR Developers',
      version: 6,
      exportedAt: new Date().toISOString(),
      data: {
        projects: projects.map((p) => ({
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
          notes: p.notes
        })),
        projectBudgets: budgets.map((b) => ({
          projectUuid: projectIdToUuid.get(b.projectId) ?? null,
          category: b.category,
          monthlyLimit: Number(b.monthlyLimit)
        })),
        vendors: vendors.map((v) => ({
          uuid: v.uuid,
          name: v.name,
          contactPerson: v.contactPerson,
          phone: v.phone,
          email: v.email,
          gstin: v.gstin,
          vendorType: v.vendorType,
          address: v.address,
          remarks: v.remarks
        })),
        expenses: expenses.map((e) => ({
          uuid: e.uuid,
          projectUuid: projectIdToUuid.get(e.projectId) ?? null,
          vendorUuid: e.vendorId ? (vendorIdToUuid.get(e.vendorId) ?? null) : null,
          vendorName: e.vendorName,
          expenseDate: e.expenseDate,
          category: e.category,
          purpose: e.purpose,
          amount: Number(e.amount),
          paymentMode: e.paymentMode,
          paymentStatus: e.paymentStatus,
          remarks: e.remarks,
          materialName: e.materialName,
          quantity: e.quantity !== null ? Number(e.quantity) : null,
          unit: e.unit,
          unitRate: e.unitRate !== null ? Number(e.unitRate) : null,
          isTotalOverridden: e.isTotalOverridden,
          attachments: attachmentEntries.filter((a) => a.expenseUuid === e.uuid)
        })),
        enquiries: enquiries.map((q) => ({
          uuid: q.uuid,
          projectUuid: projectIdToUuid.get(q.projectId) ?? null,
          customerName: q.customerName,
          phone: q.phone,
          email: q.email,
          enquiryDate: q.enquiryDate,
          interestedUnit: q.interestedUnit,
          status: q.status,
          nextFollowUpAt: q.nextFollowUpAt ? new Date(q.nextFollowUpAt).toISOString() : null,
          lastContactedAt: q.lastContactedAt ? new Date(q.lastContactedAt).toISOString() : null,
          notes: q.notes
        })),
        enquiryFollowUps: followUps.map((f) => ({
          uuid: f.uuid,
          enquiryUuid: enquiryIdToUuid.get(f.enquiryId) ?? null,
          actionType: f.actionType,
          notes: f.notes,
          contactedAt: f.contactedAt ? new Date(f.contactedAt).toISOString() : null,
          scheduledNextAt: f.scheduledNextAt ? new Date(f.scheduledNextAt).toISOString() : null
        })),
        resources: resourceEntries
      }
    };

    await recordAudit({
      userId: actor.userId,
      entityType: 'system_backup',
      entityId: 'full_zip',
      action: 'EXPORT',
      after: {
        projects: projects.length,
        expenses: expenses.length,
        enquiries: enquiries.length,
        resources: resources.length
      },
      ipAddress: actor.ip
    });

    zip.addFile('backup.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
    const zipBuffer = zip.toBuffer();

    await new Promise<void>((resolve, reject) => {
      destination.on('error', reject);
      destination.end(zipBuffer, () => resolve());
    });
  }

  private static extractArchivePayload(fileName: string, buffer: Buffer) {
    const isZip = fileName.toLowerCase().endsWith('.zip');
    let zip: AdmZip | null = null;
    let rawJson: unknown;

    if (isZip) {
      zip = new AdmZip(buffer);
      const manifestEntry = zip.getEntry('backup.json');
      if (!manifestEntry) {
        throw new AppError(400, 'INVALID_BACKUP_ZIP', 'Backup ZIP is missing backup.json manifest');
      }
      rawJson = JSON.parse(manifestEntry.getData().toString('utf8'));
    } else {
      rawJson = JSON.parse(buffer.toString('utf8'));
    }

    const parsed = backupEnvelopeSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_BACKUP_FORMAT', 'Backup file structure failed schema validation');
    }

    return { isZip, zip, envelope: parsed.data };
  }

  static inspectBackup(fileName: string, buffer: Buffer): RestorePreviewSummary {
    const { isZip, envelope } = this.extractArchivePayload(fileName, buffer);
    const d = envelope.data;
    const attachmentsCount = d.expenses.reduce(
      (acc, e) => acc + (Array.isArray(e.attachments) ? e.attachments.length : 0),
      0
    );

    return {
      format: isZip ? 'zip' : 'legacy-json',
      exportedAt: envelope.exportedAt,
      projectsCount: d.projects.length,
      expensesCount: d.expenses.length,
      attachmentsCount,
      enquiriesCount: d.enquiries.length,
      vendorsCount: d.vendors.length,
      resourcesCount: d.resources.length
    };
  }

  static async restoreFromBackup(
    fileName: string,
    buffer: Buffer,
    actor: { userId?: number; ip?: string }
  ) {
    const { zip, envelope } = this.extractArchivePayload(fileName, buffer);
    const d = envelope.data;

    // Collect existing storage keys to delete only AFTER transaction commits
    const [existingAttachments, existingResources] = await Promise.all([
      ExpenseAttachment.findAll({ attributes: ['storageKey'] }),
      Resource.findAll({ attributes: ['storageKey'] })
    ]);
    const oldKeysToDelete = [
      ...existingAttachments.map((a) => a.storageKey),
      ...existingResources.map((r) => r.storageKey)
    ];

    const newlyWrittenKeys: string[] = [];

    const extractFileBuffer = (fileMeta: Record<string, unknown>): Buffer | null => {
      const zipPath = typeof fileMeta.zipPath === 'string' ? fileMeta.zipPath : null;
      if (zip && zipPath) {
        const entry = zip.getEntry(zipPath);
        if (entry) return entry.getData();
      }
      // Legacy HTML JSON Data URL fallback
      const dataUrl = typeof fileMeta.data === 'string' ? fileMeta.data : null;
      if (dataUrl && dataUrl.includes(',')) {
        const b64 = dataUrl.split(',')[1];
        return Buffer.from(b64, 'base64');
      }
      return null;
    };

    try {
      const stats = await sequelize.transaction(async (t) => {
        // 1. Clear existing business records in safe FK order (hard delete inside restore transaction)
        await EnquiryFollowUp.destroy({ where: {}, truncate: false, transaction: t });
        await Enquiry.destroy({ where: {}, force: true, transaction: t });
        await ExpenseAttachment.destroy({ where: {}, transaction: t });
        await Expense.destroy({ where: {}, force: true, transaction: t });
        await Resource.destroy({ where: {}, force: true, transaction: t });
        await ProjectBudget.destroy({ where: {}, transaction: t });
        await Project.destroy({ where: {}, force: true, transaction: t });
        await Vendor.destroy({ where: {}, force: true, transaction: t });

        // 2. Restore Projects
        const projectUuidToId = new Map<string, number>();
        let firstProjectId: number | null = null;
        let firstProjectUuid = '';

        for (let idx = 0; idx < d.projects.length; idx++) {
          const rawP = d.projects[idx];
          const pUuid = String(rawP.uuid || rawP.id || uuidv4());
          const rawStatus = String(rawP.status || 'In Progress');
          const status = rawStatus === 'Completed' || rawStatus === 'Upcoming' ? rawStatus : 'In Progress';

          const createdP = await Project.create(
            {
              uuid: pUuid,
              code: String(rawP.code || `ARD-${String(idx + 1).padStart(3, '0')}`),
              name: String(rawP.name || `Project ${idx + 1}`),
              location: rawP.location ? String(rawP.location) : null,
              phase: rawP.phase ? String(rawP.phase) : null,
              description: rawP.description ? String(rawP.description) : null,
              status,
              startDate: rawP.startDate ? String(rawP.startDate) : null,
              expectedCompletionDate: rawP.expectedCompletionDate ? String(rawP.expectedCompletionDate) : null,
              actualCompletionDate: rawP.actualCompletionDate ? String(rawP.actualCompletionDate) : null,
              notes: rawP.notes ? String(rawP.notes) : null,
              createdBy: actor.userId ?? null
            },
            { transaction: t }
          );

          projectUuidToId.set(pUuid, createdP.id);
          if (rawP.id) projectUuidToId.set(String(rawP.id), createdP.id);
          if (firstProjectId === null) {
            firstProjectId = createdP.id;
            firstProjectUuid = createdP.uuid;
          }
        }

        const resolveProjectId = (rawRef: unknown): { id: number; uuid: string } => {
          const key = rawRef ? String(rawRef) : '';
          const id = projectUuidToId.get(key) ?? firstProjectId!;
          const uuid = Array.from(projectUuidToId.entries()).find(([, val]) => val === id)?.[0] || firstProjectUuid;
          return { id, uuid };
        };

        // 3. Restore Project Budgets (supports v6 projectBudgets or legacy v5 projectSettings)
        if (Array.isArray(d.projectBudgets)) {
          for (const b of d.projectBudgets) {
            const { id: pid } = resolveProjectId(b.projectUuid);
            await ProjectBudget.create(
              {
                projectId: pid,
                category: String(b.category || OVERALL_BUDGET_KEY),
                monthlyLimit: Number(b.monthlyLimit || 0)
              },
              { transaction: t }
            );
          }
        } else if (d.projectSettings && typeof d.projectSettings === 'object') {
          for (const [legacyProjKey, cfg] of Object.entries(d.projectSettings)) {
            const { id: pid } = resolveProjectId(legacyProjKey);
            const settingsObj = cfg as { monthlyBudget?: number; categoryBudgets?: Record<string, number> };
            if (Number(settingsObj.monthlyBudget) > 0) {
              await ProjectBudget.create(
                { projectId: pid, category: OVERALL_BUDGET_KEY, monthlyLimit: Number(settingsObj.monthlyBudget) },
                { transaction: t }
              );
            }
            for (const [cat, limit] of Object.entries(settingsObj.categoryBudgets || {})) {
              if (Number(limit) > 0) {
                const mappedCat = cat === 'Materials' ? 'Material Purchase' : cat;
                await ProjectBudget.create(
                  { projectId: pid, category: mappedCat, monthlyLimit: Number(limit) },
                  { transaction: t }
                );
              }
            }
          }
        }

        // 4. Restore Global Vendors
        const vendorUuidToId = new Map<string, number>();
        const vendorNameToId = new Map<string, number>();
        for (const rawV of d.vendors) {
          const vUuid = String(rawV.uuid || rawV.id || uuidv4());
          const vName = String(rawV.name || 'Vendor').trim();
          const createdV = await Vendor.create(
            {
              uuid: vUuid,
              name: vName,
              contactPerson: rawV.contactPerson || rawV.contact ? String(rawV.contactPerson || rawV.contact) : null,
              phone: rawV.phone ? String(rawV.phone) : null,
              email: rawV.email ? String(rawV.email) : null,
              gstin: rawV.gstin ? String(rawV.gstin).toUpperCase() : null,
              vendorType: String(rawV.vendorType || rawV.type || 'Material supplier'),
              address: rawV.address ? String(rawV.address) : null,
              remarks: rawV.remarks ? String(rawV.remarks) : null,
              createdBy: actor.userId ?? null
            },
            { transaction: t }
          );
          vendorUuidToId.set(vUuid, createdV.id);
          vendorNameToId.set(vName.toLowerCase(), createdV.id);
        }

        // 5. Restore Expenses & Attachments
        let restoredAttachments = 0;
        for (const rawE of d.expenses) {
          const { id: pid, uuid: pUuid } = resolveProjectId(rawE.projectUuid || rawE.projectId);
          const rawCat = String(rawE.category || 'Other');
          const category = rawCat === 'Materials' ? 'Material Purchase' : rawCat;
          const vName = rawE.vendorName || rawE.vendor ? String(rawE.vendorName || rawE.vendor).trim() : null;
          const rawVendorUuid = typeof rawE.vendorUuid === 'string' && rawE.vendorUuid ? rawE.vendorUuid : null;
          const vId: number | null =
            (rawVendorUuid ? vendorUuidToId.get(rawVendorUuid) : undefined) ??
            (vName ? vendorNameToId.get(vName.toLowerCase()) : undefined) ??
            null;

          const createdE = await Expense.create(
            {
              uuid: String(rawE.uuid || rawE.id || uuidv4()),
              projectId: pid,
              vendorId: vId,
              vendorName: vName,
              expenseDate: String(rawE.expenseDate || rawE.date || new Date().toISOString().slice(0, 10)),
              category,
              purpose: String(rawE.purpose || 'Expense'),
              amount: Number(rawE.amount || 0),
              paymentMode: String(rawE.paymentMode || rawE.mode || 'UPI'),
              paymentStatus: rawE.paymentStatus === 'Pending' || rawE.status === 'Pending' ? 'Pending' : 'Paid',
              remarks: rawE.remarks ? String(rawE.remarks) : null,
              materialName: rawE.materialName ? String(rawE.materialName) : null,
              quantity: rawE.quantity !== undefined && rawE.quantity !== null ? Number(rawE.quantity) : null,
              unit: rawE.unit ? String(rawE.unit) : null,
              unitRate: rawE.unitRate !== undefined && rawE.unitRate !== null ? Number(rawE.unitRate) : null,
              isTotalOverridden: Boolean(rawE.isTotalOverridden),
              createdBy: actor.userId ?? null
            },
            { transaction: t }
          );

          const atts = Array.isArray(rawE.attachments) ? (rawE.attachments as Array<Record<string, unknown>>) : [];
          for (const att of atts) {
            const origName = String(att.originalName || att.name || 'attachment.bin');
            const fileBuf = extractFileBuffer(att);
            if (!fileBuf) continue;
            const stored = await storageService.putObject(`expenses/${pUuid}`, origName, fileBuf);
            newlyWrittenKeys.push(stored.storageKey);

            await ExpenseAttachment.create(
              {
                uuid: String(att.uuid || att.id || uuidv4()),
                expenseId: createdE.id,
                originalName: origName,
                mimeType: String(att.mimeType || att.type || 'application/octet-stream'),
                fileSize: fileBuf.length,
                storageProvider: stored.provider,
                storageKey: stored.storageKey,
                uploadedBy: actor.userId ?? null
              },
              { transaction: t }
            );
            restoredAttachments += 1;
          }
        }

        // 6. Restore Enquiries & Follow-Up History
        const enquiryUuidToId = new Map<string, number>();
        for (const rawQ of d.enquiries) {
          const { id: pid } = resolveProjectId(rawQ.projectUuid || rawQ.projectId);
          const qUuid = String(rawQ.uuid || rawQ.id || uuidv4());
          const rawNext = rawQ.nextFollowUpAt || rawQ.reminderAt;
          const rawLast = rawQ.lastContactedAt || rawQ.lastContacted;

          const createdQ = await Enquiry.create(
            {
              uuid: qUuid,
              projectId: pid,
              customerName: String(rawQ.customerName || rawQ.name || 'Client'),
              phone: String(rawQ.phone || ''),
              email: rawQ.email ? String(rawQ.email) : null,
              enquiryDate: String(rawQ.enquiryDate || rawQ.createdAt || new Date().toISOString().slice(0, 10)),
              interestedUnit: rawQ.interestedUnit || rawQ.interest ? String(rawQ.interestedUnit || rawQ.interest) : null,
              status: (rawQ.status as Enquiry['status']) || 'Follow-up Scheduled',
              nextFollowUpAt: rawNext ? new Date(String(rawNext)) : null,
              lastContactedAt: rawLast ? new Date(String(rawLast)) : null,
              notes: rawQ.notes ? String(rawQ.notes) : null,
              createdBy: actor.userId ?? null
            },
            { transaction: t }
          );
          enquiryUuidToId.set(qUuid, createdQ.id);
        }

        for (const rawF of d.enquiryFollowUps) {
          const eqId = enquiryUuidToId.get(String(rawF.enquiryUuid || ''));
          if (!eqId) continue;
          await EnquiryFollowUp.create(
            {
              uuid: String(rawF.uuid || uuidv4()),
              enquiryId: eqId,
              actionType: (rawF.actionType as EnquiryFollowUp['actionType']) || 'Note',
              notes: rawF.notes ? String(rawF.notes) : null,
              contactedAt: rawF.contactedAt ? new Date(String(rawF.contactedAt)) : null,
              scheduledNextAt: rawF.scheduledNextAt ? new Date(String(rawF.scheduledNextAt)) : null,
              createdBy: actor.userId ?? null
            },
            { transaction: t }
          );
        }

        // 7. Restore Resources
        let restoredResources = 0;
        for (const rawR of d.resources) {
          const { id: pid, uuid: pUuid } = resolveProjectId(rawR.projectUuid || rawR.projectId);
          const fileObj = (rawR.file as Record<string, unknown> | undefined) ?? rawR;
          const origName = String(fileObj.originalName || fileObj.name || 'document.bin');
          const fileBuf = extractFileBuffer(fileObj);
          if (!fileBuf) continue;

          const stored = await storageService.putObject(`resources/${pUuid}`, origName, fileBuf);
          newlyWrittenKeys.push(stored.storageKey);

          await Resource.create(
            {
              uuid: String(rawR.uuid || rawR.id || uuidv4()),
              projectId: pid,
              title: String(rawR.title || origName),
              category: String(rawR.category || 'House Plan / Architectural'),
              documentDate: String(rawR.documentDate || rawR.date || new Date().toISOString().slice(0, 10)),
              versionRef: rawR.versionRef || rawR.version ? String(rawR.versionRef || rawR.version) : null,
              notes: rawR.notes ? String(rawR.notes) : null,
              originalName: origName,
              mimeType: String(fileObj.mimeType || fileObj.type || 'application/octet-stream'),
              fileSize: fileBuf.length,
              storageProvider: stored.provider,
              storageKey: stored.storageKey,
              uploadedBy: actor.userId ?? null
            },
            { transaction: t }
          );
          restoredResources += 1;
        }

        await recordAudit({
          userId: actor.userId,
          entityType: 'system_restore',
          entityId: fileName,
          action: 'RESTORE',
          after: {
            projects: d.projects.length,
            expenses: d.expenses.length,
            attachments: restoredAttachments,
            enquiries: d.enquiries.length,
            vendors: d.vendors.length,
            resources: restoredResources
          },
          ipAddress: actor.ip
        });

        return {
          projects: d.projects.length,
          expenses: d.expenses.length,
          attachments: restoredAttachments,
          enquiries: d.enquiries.length,
          vendors: d.vendors.length,
          resources: restoredResources
        };
      });

      // Clean up superseded files only after DB transaction succeeded
      for (const oldKey of oldKeysToDelete) {
        await storageService.deleteObject(oldKey);
      }

      return stats;
    } catch (err) {
      // Roll back newly written files if transaction aborted
      for (const newKey of newlyWrittenKeys) {
        await storageService.deleteObject(newKey);
      }
      throw err;
    }
  }
}