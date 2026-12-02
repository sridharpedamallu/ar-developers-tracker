import { Op } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';
import { Project } from '../../database/models/project.model';
import { Expense } from '../../database/models/expense.model';
import { Vendor } from '../../database/models/vendor.model';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';

export interface MaterialUpsertInput {
  purchaseDate: string;
  materialName: string;
  quantity: number;
  unit: string;
  unitRate: number;
  totalAmount?: number;
  isTotalOverridden?: boolean;
  supplierName?: string | null;
  paymentMode?: string;
  paymentStatus?: 'Paid' | 'Pending';
  remarks?: string | null;
}

function serializeMaterial(e: Expense) {
  const qty = Number(e.quantity ?? 0);
  const rate = Number(e.unitRate ?? 0);
  const total = Number(e.amount ?? 0);
  return {
    uuid: e.uuid,
    purchaseDate: e.expenseDate,
    materialName: e.materialName || e.purpose,
    quantity: qty,
    unit: e.unit || 'Nos',
    unitRate: rate,
    totalAmount: total,
    isTotalOverridden: e.isTotalOverridden,
    supplierName: e.vendorName,
    paymentMode: e.paymentMode,
    paymentStatus: e.paymentStatus,
    remarks: e.remarks
  };
}

export class MaterialsService {
  private static async findProjectOrThrow(projectUuid: string): Promise<Project> {
    const project = await Project.findOne({ where: { uuid: projectUuid } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    return project;
  }

  private static async resolveGlobalVendor(supplierName?: string | null): Promise<Vendor | null> {
    if (!supplierName?.trim()) return null;
    return Vendor.findOne({ where: { name: supplierName.trim() } });
  }

  static async listByProject(projectUuid: string, search?: string) {
    const project = await this.findProjectOrThrow(projectUuid);
    const allRows = await Expense.findAll({
      where: { projectId: project.id, category: 'Material Purchase' },
      order: [
        ['expenseDate', 'DESC'],
        ['id', 'DESC']
      ]
    });

    const allSerialized = allRows.map(serializeMaterial);
    const kpis = {
      totalCost: Math.round(allSerialized.reduce((acc, m) => acc + m.totalAmount, 0) * 100) / 100,
      totalQuantity: Math.round(allSerialized.reduce((acc, m) => acc + m.quantity, 0) * 1000) / 1000,
      entriesCount: allSerialized.length
    };

    const q = search?.trim().toLowerCase() ?? '';
    const filtered = q
      ? allSerialized.filter((m) =>
          [m.materialName, m.supplierName ?? '', m.remarks ?? '', m.unit].join(' ').toLowerCase().includes(q)
        )
      : allSerialized;

    return { materials: filtered, kpis };
  }

  static async create(projectUuid: string, input: MaterialUpsertInput, actor: { userId?: number; ip?: string }) {
    const project = await this.findProjectOrThrow(projectUuid);
    const vendor = await this.resolveGlobalVendor(input.supplierName);

    const qty = Number(input.quantity);
    const rate = Number(input.unitRate);
    const overridden = Boolean(input.isTotalOverridden);
    const finalTotal =
      overridden && input.totalAmount !== undefined
        ? Math.round(Number(input.totalAmount) * 100) / 100
        : Math.round(qty * rate * 100) / 100;

    const created = await Expense.create({
      uuid: uuidv4(),
      projectId: project.id,
      vendorId: vendor?.id ?? null,
      vendorName: input.supplierName?.trim() || null,
      expenseDate: input.purchaseDate,
      category: 'Material Purchase',
      purpose: input.materialName.trim(),
      materialName: input.materialName.trim(),
      quantity: qty,
      unit: input.unit,
      unitRate: rate,
      amount: finalTotal,
      isTotalOverridden: overridden,
      paymentMode: input.paymentMode || 'UPI',
      paymentStatus: input.paymentStatus || 'Paid',
      remarks: input.remarks?.trim() || null,
      createdBy: actor.userId ?? null
    });

    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'material_expense',
      entityId: created.uuid,
      action: 'CREATE',
      after: { materialName: created.materialName, qty, unit: created.unit, total: finalTotal },
      ipAddress: actor.ip
    });

    return serializeMaterial(created);
  }

  static async update(
    projectUuid: string,
    materialUuid: string,
    input: Partial<MaterialUpsertInput>,
    actor: { userId?: number; ip?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const record = await Expense.findOne({
      where: { uuid: materialUuid, projectId: project.id, category: 'Material Purchase' }
    });
    if (!record) throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material entry not found');

    if (input.purchaseDate !== undefined) record.expenseDate = input.purchaseDate;
    if (input.materialName !== undefined) {
      record.materialName = input.materialName.trim();
      record.purpose = input.materialName.trim();
    }
    if (input.quantity !== undefined) record.quantity = Number(input.quantity);
    if (input.unit !== undefined) record.unit = input.unit;
    if (input.unitRate !== undefined) record.unitRate = Number(input.unitRate);
    if (input.isTotalOverridden !== undefined) record.isTotalOverridden = Boolean(input.isTotalOverridden);
    if (input.paymentMode !== undefined) record.paymentMode = input.paymentMode;
    if (input.paymentStatus !== undefined) record.paymentStatus = input.paymentStatus;
    if (input.remarks !== undefined) record.remarks = input.remarks?.trim() || null;

    if (input.supplierName !== undefined) {
      const vendor = await this.resolveGlobalVendor(input.supplierName);
      record.vendorId = vendor?.id ?? null;
      record.vendorName = input.supplierName?.trim() || null;
    }

    const qty = Number(record.quantity ?? 0);
    const rate = Number(record.unitRate ?? 0);
    if (record.isTotalOverridden && input.totalAmount !== undefined) {
      record.amount = Math.round(Number(input.totalAmount) * 100) / 100;
    } else if (!record.isTotalOverridden) {
      record.amount = Math.round(qty * rate * 100) / 100;
    }

    await record.save();
    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'material_expense',
      entityId: record.uuid,
      action: 'UPDATE',
      after: { materialName: record.materialName, total: Number(record.amount) },
      ipAddress: actor.ip
    });

    return serializeMaterial(record);
  }

  static async softDelete(projectUuid: string, materialUuid: string, actor: { userId?: number; ip?: string }) {
    const project = await this.findProjectOrThrow(projectUuid);
    const record = await Expense.findOne({
      where: { uuid: materialUuid, projectId: project.id, category: 'Material Purchase' }
    });
    if (!record) throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material entry not found');

    await record.destroy();
    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: 'material_expense',
      entityId: record.uuid,
      action: 'DELETE',
      before: { materialName: record.materialName, total: Number(record.amount) },
      ipAddress: actor.ip
    });
  }

  static async buildCsv(projectUuid: string): Promise<{ filename: string; csvContent: string }> {
    const project = await this.findProjectOrThrow(projectUuid);
    const { materials } = await this.listByProject(projectUuid);

    const headers = ['Date', 'Material', 'Quantity', 'Unit', 'Rate INR', 'Total INR', 'Supplier', 'Remarks'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = materials.map((m) =>
      [
        m.purchaseDate,
        m.materialName,
        m.quantity,
        m.unit,
        m.unitRate.toFixed(2),
        m.totalAmount.toFixed(2),
        m.supplierName ?? '',
        m.remarks ?? ''
      ]
        .map(esc)
        .join(',')
    );

    const slug = project.name.replace(/\W+/g, '-');
    return {
      filename: `AR-Developers-${slug}-materials.csv`,
      csvContent: '\ufeff' + [headers.map(esc).join(','), ...rows].join('\r\n')
    };
  }
}