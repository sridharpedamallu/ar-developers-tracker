import { v4 as uuidv4 } from 'uuid';
import { Vendor } from '../../database/models/vendor.model';
import { Expense } from '../../database/models/expense.model';
import { Project } from '../../database/models/project.model';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';

export interface VendorUpsertInput {
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  vendorType: string;
  address?: string | null;
  remarks?: string | null;
}

export class VendorsService {
  static async list(filters: { projectUuid?: string; search?: string; vendorType?: string }) {
    let activeProjectId: number | null = null;
    if (filters.projectUuid) {
      const proj = await Project.findOne({ where: { uuid: filters.projectUuid }, attributes: ['id'] });
      activeProjectId = proj?.id ?? null;
    }

    const [vendors, expenses] = await Promise.all([
      Vendor.findAll({ order: [['name', 'ASC']] }),
      Expense.findAll({ attributes: ['projectId', 'vendorId', 'vendorName', 'amount'] })
    ]);

    const q = filters.search?.trim().toLowerCase() ?? '';
    const filtered = vendors.filter(
      (v) =>
        (!filters.vendorType || v.vendorType === filters.vendorType) &&
        (!q ||
          [v.name, v.contactPerson ?? '', v.phone ?? '', v.email ?? '', v.gstin ?? '', v.vendorType]
            .join(' ')
            .toLowerCase()
            .includes(q))
    );

    const items = filtered.map((v) => {
      const vNameLower = v.name.trim().toLowerCase();
      let projectSpend = 0;
      let totalSpend = 0;

      for (const e of expenses) {
        const matches =
          e.vendorId === v.id || (e.vendorName && e.vendorName.trim().toLowerCase() === vNameLower);
        if (!matches) continue;
        const amt = Number(e.amount || 0);
        totalSpend += amt;
        if (activeProjectId !== null && e.projectId === activeProjectId) {
          projectSpend += amt;
        }
      }

      return {
        uuid: v.uuid,
        name: v.name,
        contactPerson: v.contactPerson,
        phone: v.phone,
        email: v.email,
        gstin: v.gstin,
        vendorType: v.vendorType,
        address: v.address,
        remarks: v.remarks,
        projectSpend: Math.round(projectSpend * 100) / 100,
        totalSpend: Math.round(totalSpend * 100) / 100
      };
    });

    return {
      vendors: items,
      totalDirectoryCount: vendors.length
    };
  }

  static async create(input: VendorUpsertInput, actor: { userId?: number; ip?: string }) {
    const dup = await Vendor.findOne({ where: { name: input.name.trim() } });
    if (dup) {
      throw new AppError(409, 'VENDOR_EXISTS', `Vendor "${input.name.trim()}" already exists in the directory`);
    }

    const vendor = await Vendor.create({
      uuid: uuidv4(),
      name: input.name.trim(),
      contactPerson: input.contactPerson?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      gstin: input.gstin?.trim().toUpperCase() || null,
      vendorType: input.vendorType,
      address: input.address?.trim() || null,
      remarks: input.remarks?.trim() || null,
      createdBy: actor.userId ?? null
    });

    await recordAudit({
      userId: actor.userId,
      entityType: 'vendor',
      entityId: vendor.uuid,
      action: 'CREATE',
      after: { name: vendor.name, vendorType: vendor.vendorType, gstin: vendor.gstin },
      ipAddress: actor.ip
    });

    return {
      uuid: vendor.uuid,
      name: vendor.name,
      contactPerson: vendor.contactPerson,
      phone: vendor.phone,
      email: vendor.email,
      gstin: vendor.gstin,
      vendorType: vendor.vendorType,
      address: vendor.address,
      remarks: vendor.remarks,
      projectSpend: 0,
      totalSpend: 0
    };
  }

  static async update(uuid: string, input: Partial<VendorUpsertInput>, actor: { userId?: number; ip?: string }) {
    const vendor = await Vendor.findOne({ where: { uuid } });
    if (!vendor) throw new AppError(404, 'VENDOR_NOT_FOUND', 'Vendor not found');

    const prevName = vendor.name;
    if (input.name !== undefined) vendor.name = input.name.trim();
    if (input.contactPerson !== undefined) vendor.contactPerson = input.contactPerson?.trim() || null;
    if (input.phone !== undefined) vendor.phone = input.phone?.trim() || null;
    if (input.email !== undefined) vendor.email = input.email?.trim() || null;
    if (input.gstin !== undefined) vendor.gstin = input.gstin?.trim().toUpperCase() || null;
    if (input.vendorType !== undefined) vendor.vendorType = input.vendorType;
    if (input.address !== undefined) vendor.address = input.address?.trim() || null;
    if (input.remarks !== undefined) vendor.remarks = input.remarks?.trim() || null;

    await vendor.save();

    // Keep vendorName snapshot synchronized on linked expenses if renamed
    if (prevName !== vendor.name) {
      await Expense.update({ vendorName: vendor.name }, { where: { vendorId: vendor.id } });
    }

    await recordAudit({
      userId: actor.userId,
      entityType: 'vendor',
      entityId: vendor.uuid,
      action: 'UPDATE',
      before: { name: prevName },
      after: { name: vendor.name, vendorType: vendor.vendorType },
      ipAddress: actor.ip
    });

    return vendor;
  }

  static async softDelete(uuid: string, actor: { userId?: number; ip?: string }) {
    const vendor = await Vendor.findOne({ where: { uuid } });
    if (!vendor) throw new AppError(404, 'VENDOR_NOT_FOUND', 'Vendor not found');

    await vendor.destroy();
    await recordAudit({
      userId: actor.userId,
      entityType: 'vendor',
      entityId: vendor.uuid,
      action: 'DELETE',
      before: { name: vendor.name },
      ipAddress: actor.ip
    });
  }

  static async buildCsv(): Promise<{ filename: string; csvContent: string }> {
    const { vendors } = await this.list({});
    const headers = ['Vendor', 'Contact', 'Phone', 'Email', 'GSTIN', 'Type', 'Address', 'Remarks'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = vendors.map((v) =>
      [v.name, v.contactPerson ?? '', v.phone ?? '', v.email ?? '', v.gstin ?? '', v.vendorType, v.address ?? '', v.remarks ?? '']
        .map(esc)
        .join(',')
    );

    return {
      filename: 'AR-Developers-vendors.csv',
      csvContent: '\ufeff' + [headers.map(esc).join(','), ...rows].join('\r\n')
    };
  }
}