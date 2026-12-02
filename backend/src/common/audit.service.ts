import { AuditLog } from '../database/models';

export interface AuditEntryInput {
  userId?: number | null;
  projectId?: number | null;
  entityType: string;
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}

export async function recordAudit(input: AuditEntryInput): Promise<void> {
  await AuditLog.create({
    userId: input.userId ?? null,
    projectId: input.projectId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    beforeJson: input.before ?? null,
    afterJson: input.after ?? null,
    ipAddress: input.ipAddress ?? null
  });
}