import { Op } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';
import { sequelize } from '../../database/connection';
import { Project } from '../../database/models/project.model';
import { Enquiry, EnquiryFollowUp } from '../../database/models/enquiry.model';
import { User } from '../../database/models';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { EnquiryStatus, FollowUpActionType } from '../../common/constants';

export interface EnquiryCreateInput {
  customerName: string;
  phone: string;
  email?: string | null;
  enquiryDate?: string;
  interestedUnit?: string | null;
  status: EnquiryStatus;
  nextFollowUpAt?: string | null;
  notes?: string | null;
}

export interface FollowUpCreateInput {
  actionType: FollowUpActionType;
  notes?: string | null;
  markContacted?: boolean;
  nextFollowUpAt?: string | null;
  nextStatus?: EnquiryStatus;
}

export type ReminderKind = 'overdue' | 'due-today' | 'upcoming' | 'none';

function computeReminderMeta(e: Enquiry): { reminderKind: ReminderKind; isDue: boolean } {
  if (!e.nextFollowUpAt || e.status === 'Converted' || e.status === 'Closed') {
    return { reminderKind: 'none', isDue: false };
  }
  const target = new Date(e.nextFollowUpAt);
  if (isNaN(target.getTime())) {
    return { reminderKind: 'none', isDue: false };
  }
  const now = new Date();
  if (target.getTime() <= now.getTime()) {
    return { reminderKind: 'overdue', isDue: true };
  }
  const todayStr = now.toISOString().slice(0, 10);
  const targetStr = target.toISOString().slice(0, 10);
  if (targetStr === todayStr) {
    return { reminderKind: 'due-today', isDue: true };
  }
  return { reminderKind: 'upcoming', isDue: false };
}

function serializeEnquiry(e: Enquiry, includeHistory = false) {
  const { reminderKind, isDue } = computeReminderMeta(e);
  return {
    uuid: e.uuid,
    projectUuid: e.project?.uuid ?? null,
    projectName: e.project?.name ?? null,
    customerName: e.customerName,
    phone: e.phone,
    email: e.email,
    enquiryDate: e.enquiryDate,
    interestedUnit: e.interestedUnit,
    status: e.status,
    nextFollowUpAt: e.nextFollowUpAt ? new Date(e.nextFollowUpAt).toISOString() : null,
    lastContactedAt: e.lastContactedAt ? new Date(e.lastContactedAt).toISOString() : null,
    notes: e.notes,
    reminderKind,
    isDue,
    ...(includeHistory
      ? {
          followUps: (e.followUps ?? []).map((f) => ({
            uuid: f.uuid,
            actionType: f.actionType,
            notes: f.notes,
            contactedAt: f.contactedAt ? new Date(f.contactedAt).toISOString() : null,
            scheduledNextAt: f.scheduledNextAt ? new Date(f.scheduledNextAt).toISOString() : null,
            createdByName: f.author?.name ?? 'System',
            createdAt: new Date(f.createdAt).toISOString()
          }))
        }
      : {})
  };
}

export class EnquiriesService {
  private static async findProjectOrThrow(projectUuid: string): Promise<Project> {
    const project = await Project.findOne({ where: { uuid: projectUuid } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    return project;
  }

  static async portfolioSummary() {
    const rows = await Enquiry.findAll({
      include: [{ model: Project, as: 'project', required: true }],
      order: [['id', 'DESC']]
    });

    const serialized = rows.map((r) => serializeEnquiry(r, false));
    serialized.sort((a, b) => {
      if (a.isDue && !b.isDue) return -1;
      if (!a.isDue && b.isDue) return 1;
      if (a.nextFollowUpAt && b.nextFollowUpAt) return a.nextFollowUpAt.localeCompare(b.nextFollowUpAt);
      if (a.nextFollowUpAt) return -1;
      if (b.nextFollowUpAt) return 1;
      return b.enquiryDate.localeCompare(a.enquiryDate);
    });

    const dueList = serialized.filter((x) => x.isDue);

    return {
      totalCount: serialized.length,
      dueCount: dueList.length,
      dueEnquiries: dueList,
      recentEnquiries: serialized.slice(0, 12)
    };
  }

  static async listByProject(
    projectUuid: string,
    filters: { search?: string; status?: string; sort?: 'reminder' | 'newest' }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const allRows = await Enquiry.findAll({
      where: { projectId: project.id },
      include: [{ model: Project, as: 'project' }]
    });

    const allSerialized = allRows.map((r) => serializeEnquiry(r, false));
    const kpis = {
      total: allSerialized.length,
      dueOrOverdue: allSerialized.filter((x) => x.isDue).length,
      upcoming: allSerialized.filter((x) => x.reminderKind === 'upcoming').length,
      converted: allSerialized.filter((x) => x.status === 'Converted').length
    };

    const q = filters.search?.trim().toLowerCase() ?? '';
    const filtered = allSerialized.filter(
      (item) =>
        (!q ||
          [item.customerName, item.phone, item.email ?? '', item.interestedUnit ?? '', item.notes ?? '']
            .join(' ')
            .toLowerCase()
            .includes(q)) &&
        (!filters.status || item.status === filters.status)
    );

    filtered.sort((a, b) => {
      if (filters.sort === 'newest') {
        return b.enquiryDate.localeCompare(a.enquiryDate);
      }
      if (a.isDue && !b.isDue) return -1;
      if (!a.isDue && b.isDue) return 1;
      if (a.nextFollowUpAt && b.nextFollowUpAt) return a.nextFollowUpAt.localeCompare(b.nextFollowUpAt);
      if (a.nextFollowUpAt) return -1;
      if (b.nextFollowUpAt) return 1;
      return b.enquiryDate.localeCompare(a.enquiryDate);
    });

    return { enquiries: filtered, kpis };
  }

  static async getDetail(projectUuid: string, enquiryUuid: string) {
    const project = await this.findProjectOrThrow(projectUuid);
    const enquiry = await Enquiry.findOne({
      where: { uuid: enquiryUuid, projectId: project.id },
      include: [
        { model: Project, as: 'project' },
        {
          model: EnquiryFollowUp,
          as: 'followUps',
          include: [{ model: User, as: 'author', attributes: ['name'] }]
        }
      ],
      order: [[{ model: EnquiryFollowUp, as: 'followUps' }, 'createdAt', 'DESC']]
    });
    if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found');
    return serializeEnquiry(enquiry, true);
  }

  static async create(projectUuid: string, input: EnquiryCreateInput, actor: { userId?: number; ip?: string }) {
    const project = await this.findProjectOrThrow(projectUuid);

    return sequelize.transaction(async (t) => {
      const nextFollowUp = input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null;
      const enquiry = await Enquiry.create(
        {
          uuid: uuidv4(),
          projectId: project.id,
          customerName: input.customerName.trim(),
          phone: input.phone.trim(),
          email: input.email?.trim() || null,
          enquiryDate: input.enquiryDate || new Date().toISOString().slice(0, 10),
          interestedUnit: input.interestedUnit?.trim() || null,
          status: input.status,
          nextFollowUpAt: nextFollowUp,
          notes: input.notes?.trim() || null,
          createdBy: actor.userId ?? null
        },
        { transaction: t }
      );

      await EnquiryFollowUp.create(
        {
          uuid: uuidv4(),
          enquiryId: enquiry.id,
          actionType: 'Created',
          notes: input.notes?.trim() || `Enquiry logged (${input.status})`,
          scheduledNextAt: nextFollowUp,
          createdBy: actor.userId ?? null
        },
        { transaction: t }
      );

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'enquiry',
        entityId: enquiry.uuid,
        action: 'CREATE',
        after: { customerName: enquiry.customerName, phone: enquiry.phone, status: enquiry.status },
        ipAddress: actor.ip
      });

      const reloaded = await Enquiry.findByPk(enquiry.id, {
        include: [{ model: Project, as: 'project' }],
        transaction: t
      });
      return serializeEnquiry(reloaded!, false);
    });
  }

  static async update(
    projectUuid: string,
    enquiryUuid: string,
    input: Partial<EnquiryCreateInput>,
    actor: { userId?: number; ip?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);

    return sequelize.transaction(async (t) => {
      const enquiry = await Enquiry.findOne({
        where: { uuid: enquiryUuid, projectId: project.id },
        include: [{ model: Project, as: 'project' }],
        transaction: t
      });
      if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found');

      const prevStatus = enquiry.status;
      const prevReminder = enquiry.nextFollowUpAt ? new Date(enquiry.nextFollowUpAt).toISOString() : null;

      if (input.customerName !== undefined) enquiry.customerName = input.customerName.trim();
      if (input.phone !== undefined) enquiry.phone = input.phone.trim();
      if (input.email !== undefined) enquiry.email = input.email?.trim() || null;
      if (input.enquiryDate !== undefined) enquiry.enquiryDate = input.enquiryDate;
      if (input.interestedUnit !== undefined) enquiry.interestedUnit = input.interestedUnit?.trim() || null;
      if (input.status !== undefined) enquiry.status = input.status;
      if (input.notes !== undefined) enquiry.notes = input.notes?.trim() || null;
      if (input.nextFollowUpAt !== undefined) {
        enquiry.nextFollowUpAt = input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null;
      }

      await enquiry.save({ transaction: t });

      const nextReminder = enquiry.nextFollowUpAt ? new Date(enquiry.nextFollowUpAt).toISOString() : null;
      if (prevStatus !== enquiry.status || prevReminder !== nextReminder) {
        await EnquiryFollowUp.create(
          {
            uuid: uuidv4(),
            enquiryId: enquiry.id,
            actionType: 'Status Change',
            notes: `Updated status to ${enquiry.status}${nextReminder ? ' · Reminder scheduled' : ''}`,
            scheduledNextAt: enquiry.nextFollowUpAt,
            createdBy: actor.userId ?? null
          },
          { transaction: t }
        );
      }

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'enquiry',
        entityId: enquiry.uuid,
        action: 'UPDATE',
        after: { customerName: enquiry.customerName, status: enquiry.status },
        ipAddress: actor.ip
      });

      return serializeEnquiry(enquiry, false);
    });
  }

  static async logFollowUp(
    projectUuid: string,
    enquiryUuid: string,
    input: FollowUpCreateInput,
    actor: { userId?: number; ip?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);

    return sequelize.transaction(async (t) => {
      const enquiry = await Enquiry.findOne({
        where: { uuid: enquiryUuid, projectId: project.id },
        include: [{ model: Project, as: 'project' }],
        transaction: t
      });
      if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found');

      const now = new Date();
      let scheduledNext: Date | null = enquiry.nextFollowUpAt;

      if (input.actionType === 'Snooze') {
        scheduledNext = input.nextFollowUpAt
          ? new Date(input.nextFollowUpAt)
          : new Date(Date.now() + 24 * 3600 * 1000);
        enquiry.nextFollowUpAt = scheduledNext;
      } else if (input.markContacted) {
        enquiry.lastContactedAt = now;
        scheduledNext = input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null;
        enquiry.nextFollowUpAt = scheduledNext;
        if (input.nextStatus) {
          enquiry.status = input.nextStatus;
        } else if (enquiry.status === 'New' || enquiry.status === 'Follow-up Scheduled') {
          enquiry.status = 'Site Visited';
        }
      } else if (input.nextFollowUpAt !== undefined) {
        scheduledNext = input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null;
        enquiry.nextFollowUpAt = scheduledNext;
        if (input.nextStatus) enquiry.status = input.nextStatus;
      }

      await enquiry.save({ transaction: t });

      await EnquiryFollowUp.create(
        {
          uuid: uuidv4(),
          enquiryId: enquiry.id,
          actionType: input.actionType,
          notes:
            input.notes?.trim() ||
            (input.actionType === 'Snooze'
              ? 'Reminder snoozed by 24 hours'
              : input.markContacted
                ? `Marked contacted (${enquiry.status})`
                : 'Follow-up note logged'),
          contactedAt: input.markContacted ? now : null,
          scheduledNextAt: scheduledNext,
          createdBy: actor.userId ?? null
        },
        { transaction: t }
      );

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: 'enquiry_follow_up',
        entityId: enquiry.uuid,
        action: 'UPDATE',
        after: { actionType: input.actionType, status: enquiry.status },
        ipAddress: actor.ip
      });

      return serializeEnquiry(enquiry, false);
    });
  }

  static async softDelete(projectUuid: string, enquiryUuid: string, actor: { userId?: number; ip?: string }) {
    const project = await this.findProjectOrThrow(projectUuid);
    const enquiry = await Enquiry.findOne({ where: { uuid: enquiryUuid, projectId: project.id } });
    if (!enquiry) throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found');

    await enquiry.destroy();
    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'enquiry',
      entityId: enquiry.uuid,
      action: 'DELETE',
      before: { customerName: enquiry.customerName, phone: enquiry.phone },
      ipAddress: actor.ip
    });
  }
}