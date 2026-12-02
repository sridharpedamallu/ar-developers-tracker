import { Op, Order } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import { sequelize } from "../../database/connection";
import { Project } from "../../database/models/project.model";
import {
  Expense,
  ExpenseAttachment,
} from "../../database/models/expense.model";
import { AppError } from "../../common/app-error";
import { recordAudit } from "../../common/audit.service";
import { storageService } from "../../common/storage.service";
import { PaymentStatus } from "../../common/constants";
import { Vendor } from "../../database/models/vendor.model";

export interface ExpenseQueryFilters {
  search?: string;
  category?: string;
  month?: string; // YYYY-MM
  paymentMode?: string;
  paymentStatus?: PaymentStatus;
  sort?: "newest" | "oldest" | "highest" | "lowest";
}

export interface ExpenseCreateInput {
  expenseDate: string;
  category: string;
  purpose: string;
  amount: number;
  paymentMode: string;
  paymentStatus: PaymentStatus;
  vendorName?: string | null;
  remarks?: string | null;
  materialName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  unitRate?: number | null;
  isTotalOverridden?: boolean;
}

function serializeExpense(e: Expense) {
  return {
    uuid: e.uuid,
    expenseDate: e.expenseDate,
    category: e.category,
    purpose: e.purpose,
    amount: Number(e.amount),
    paymentMode: e.paymentMode,
    paymentStatus: e.paymentStatus,
    vendorName: e.vendorName,
    remarks: e.remarks,
    materialName: e.materialName,
    quantity: e.quantity !== null ? Number(e.quantity) : null,
    unit: e.unit,
    unitRate: e.unitRate !== null ? Number(e.unitRate) : null,
    isTotalOverridden: e.isTotalOverridden,
    attachments: (e.attachments ?? []).map((a) => ({
      uuid: a.uuid,
      originalName: a.originalName,
      mimeType: a.mimeType,
      fileSize: Number(a.fileSize),
    })),
  };
}

export class ExpensesService {
  private static async findProjectOrThrow(
    projectUuid: string,
  ): Promise<Project> {
    const project = await Project.findOne({ where: { uuid: projectUuid } });
    if (!project)
      throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found");
    return project;
  }

  static async list(projectUuid: string, filters: ExpenseQueryFilters) {
    const project = await this.findProjectOrThrow(projectUuid);
    const where: Record<string, unknown> = { projectId: project.id };

    if (filters.category) where.category = filters.category;
    if (filters.paymentMode) where.paymentMode = filters.paymentMode;
    if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
    if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
      where.expenseDate = { [Op.like]: `${filters.month}%` };
    }
    if (filters.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      where[Op.or as unknown as string] = [
        { purpose: { [Op.like]: q } },
        { vendorName: { [Op.like]: q } },
        { remarks: { [Op.like]: q } },
        { materialName: { [Op.like]: q } },
      ];
    }

    const orderMap: Record<string, Order> = {
      newest: [
        ["expenseDate", "DESC"],
        ["id", "DESC"],
      ],
      oldest: [
        ["expenseDate", "ASC"],
        ["id", "ASC"],
      ],
      highest: [
        ["amount", "DESC"],
        ["expenseDate", "DESC"],
      ],
      lowest: [
        ["amount", "ASC"],
        ["expenseDate", "DESC"],
      ],
    };
    const order = orderMap[filters.sort || "newest"] || orderMap.newest;

    const [rows, allForMonths] = await Promise.all([
      Expense.findAll({
        where,
        include: [{ model: ExpenseAttachment, as: "attachments" }],
        order,
      }),
      Expense.findAll({
        attributes: ["expenseDate"],
        where: { projectId: project.id },
      }),
    ]);

    const items = rows.map(serializeExpense);
    const totalAmount = items.reduce((acc, x) => acc + x.amount, 0);
    const monthsSet = new Set(
      allForMonths.map((r) => r.expenseDate.slice(0, 7)),
    );
    monthsSet.add(new Date().toISOString().slice(0, 7));

    return {
      expenses: items,
      summary: {
        count: items.length,
        totalAmount: Math.round(totalAmount * 100) / 100,
        projectTotalCount: allForMonths.length,
      },
      availableMonths: Array.from(monthsSet).sort().reverse(),
    };
  }

  static async create(
    projectUuid: string,
    input: ExpenseCreateInput,
    files: Express.Multer.File[],
    actor: { userId?: number; ip?: string },
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const storedKeys: string[] = [];

    try {
      return await sequelize.transaction(async (t) => {
        const isMaterial = input.category === "Material Purchase";
        let finalAmount = Number(input.amount);

        if (
          isMaterial &&
          input.quantity &&
          input.unitRate !== undefined &&
          input.unitRate !== null &&
          !input.isTotalOverridden
        ) {
          finalAmount =
            Math.round(Number(input.quantity) * Number(input.unitRate) * 100) /
            100;
        }

        const matchedVendor = await Vendor.findOne({
          where: { name: input.vendorName?.trim() },
          transaction: t,
        });

        const expense = await Expense.create(
          {
            uuid: uuidv4(),
            projectId: project.id,
            expenseDate: input.expenseDate,
            category: input.category,
            purpose: input.purpose.trim(),
            amount: finalAmount,
            paymentMode: input.paymentMode,
            paymentStatus: input.paymentStatus,
            vendorName: input.vendorName?.trim() || null,
            vendorId: matchedVendor?.id ?? null,
            remarks: input.remarks?.trim() || null,
            materialName: isMaterial
              ? input.materialName?.trim() || input.purpose.trim()
              : null,
            quantity:
              isMaterial && input.quantity ? Number(input.quantity) : null,
            unit: isMaterial ? input.unit || null : null,
            unitRate:
              isMaterial &&
              input.unitRate !== undefined &&
              input.unitRate !== null
                ? Number(input.unitRate)
                : null,
            isTotalOverridden: isMaterial
              ? Boolean(input.isTotalOverridden)
              : false,
            createdBy: actor.userId ?? null,
          },
          { transaction: t },
        );

        for (const f of files) {
          const stored = await storageService.putObject(
            `expenses/${project.uuid}`,
            f.originalname,
            f.buffer,
          );
          storedKeys.push(stored.storageKey);
          await ExpenseAttachment.create(
            {
              uuid: uuidv4(),
              expenseId: expense.id,
              originalName: f.originalname,
              mimeType: f.mimetype || "application/octet-stream",
              fileSize: f.size,
              storageProvider: stored.provider,
              storageKey: stored.storageKey,
              uploadedBy: actor.userId ?? null,
            },
            { transaction: t },
          );
        }

        await recordAudit({
          userId: actor.userId,
          projectId: project.id,
          entityType: "expense",
          entityId: expense.uuid,
          action: "CREATE",
          after: {
            date: expense.expenseDate,
            category: expense.category,
            purpose: expense.purpose,
            amount: finalAmount,
          },
          ipAddress: actor.ip,
        });

        const reloaded = await Expense.findByPk(expense.id, {
          include: [{ model: ExpenseAttachment, as: "attachments" }],
          transaction: t,
        });
        return serializeExpense(reloaded!);
      });
    } catch (err) {
      for (const key of storedKeys) await storageService.deleteObject(key);
      throw err;
    }
  }

  static async update(
    projectUuid: string,
    expenseUuid: string,
    input: Partial<ExpenseCreateInput>,
    files: Express.Multer.File[],
    actor: { userId?: number; ip?: string },
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const storedKeys: string[] = [];

    try {
      return await sequelize.transaction(async (t) => {
        const expense = await Expense.findOne({
          where: { uuid: expenseUuid, projectId: project.id },
          transaction: t,
        });
        if (!expense)
          throw new AppError(
            404,
            "EXPENSE_NOT_FOUND",
            "Expense record not found",
          );

        const before = {
          date: expense.expenseDate,
          category: expense.category,
          purpose: expense.purpose,
          amount: Number(expense.amount),
        };

        if (input.expenseDate !== undefined)
          expense.expenseDate = input.expenseDate;
        if (input.category !== undefined) expense.category = input.category;
        if (input.purpose !== undefined) expense.purpose = input.purpose.trim();
        if (input.paymentMode !== undefined)
          expense.paymentMode = input.paymentMode;
        if (input.paymentStatus !== undefined)
          expense.paymentStatus = input.paymentStatus;
        if (input.vendorName !== undefined)
          expense.vendorName = input.vendorName?.trim() || null;
        if (input.remarks !== undefined)
          expense.remarks = input.remarks?.trim() || null;

        if (input.vendorName !== undefined) {
          const trimmedVendor = input.vendorName?.trim() || null;
          const matchedVendor = trimmedVendor
            ? await Vendor.findOne({
                where: { name: trimmedVendor },
                transaction: t,
              })
            : null;
          expense.vendorId = matchedVendor?.id ?? null;
          expense.vendorName = trimmedVendor;
        }

        const isMaterial = expense.category === "Material Purchase";
        if (isMaterial) {
          if (input.materialName !== undefined)
            expense.materialName =
              input.materialName?.trim() || expense.purpose;
          if (input.quantity !== undefined)
            expense.quantity =
              input.quantity !== null ? Number(input.quantity) : null;
          if (input.unit !== undefined) expense.unit = input.unit || null;
          if (input.unitRate !== undefined)
            expense.unitRate =
              input.unitRate !== null ? Number(input.unitRate) : null;
          if (input.isTotalOverridden !== undefined)
            expense.isTotalOverridden = Boolean(input.isTotalOverridden);

          if (
            expense.quantity &&
            expense.unitRate !== null &&
            !expense.isTotalOverridden
          ) {
            expense.amount =
              Math.round(
                Number(expense.quantity) * Number(expense.unitRate) * 100,
              ) / 100;
          } else if (input.amount !== undefined) {
            expense.amount = Number(input.amount);
          }
        } else {
          expense.materialName = null;
          expense.quantity = null;
          expense.unit = null;
          expense.unitRate = null;
          expense.isTotalOverridden = false;
          if (input.amount !== undefined) expense.amount = Number(input.amount);
        }

        await expense.save({ transaction: t });

        for (const f of files) {
          const stored = await storageService.putObject(
            `expenses/${project.uuid}`,
            f.originalname,
            f.buffer,
          );
          storedKeys.push(stored.storageKey);
          await ExpenseAttachment.create(
            {
              uuid: uuidv4(),
              expenseId: expense.id,
              originalName: f.originalname,
              mimeType: f.mimetype || "application/octet-stream",
              fileSize: f.size,
              storageProvider: stored.provider,
              storageKey: stored.storageKey,
              uploadedBy: actor.userId ?? null,
            },
            { transaction: t },
          );
        }

        await recordAudit({
          userId: actor.userId,
          projectId: project.id,
          entityType: "expense",
          entityId: expense.uuid,
          action: "UPDATE",
          before,
          after: {
            date: expense.expenseDate,
            category: expense.category,
            purpose: expense.purpose,
            amount: Number(expense.amount),
          },
          ipAddress: actor.ip,
        });

        const reloaded = await Expense.findByPk(expense.id, {
          include: [{ model: ExpenseAttachment, as: "attachments" }],
          transaction: t,
        });
        return serializeExpense(reloaded!);
      });
    } catch (err) {
      for (const key of storedKeys) await storageService.deleteObject(key);
      throw err;
    }
  }

  static async deleteAttachment(
    projectUuid: string,
    attachmentUuid: string,
    actor: { userId?: number; ip?: string },
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const attachment = await ExpenseAttachment.findOne({
      where: { uuid: attachmentUuid },
      include: [
        { model: Expense, as: "expense", where: { projectId: project.id } },
      ],
    });
    if (!attachment)
      throw new AppError(404, "ATTACHMENT_NOT_FOUND", "Attachment not found");

    const key = attachment.storageKey;
    await attachment.destroy();
    await storageService.deleteObject(key);

    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: "expense_attachment",
      entityId: attachmentUuid,
      action: "DELETE",
      ipAddress: actor.ip,
    });
  }

  static async getAttachmentForDownload(
    projectUuid: string,
    attachmentUuid: string,
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const attachment = await ExpenseAttachment.findOne({
      where: { uuid: attachmentUuid },
      include: [
        { model: Expense, as: "expense", where: { projectId: project.id } },
      ],
    });
    if (!attachment)
      throw new AppError(404, "ATTACHMENT_NOT_FOUND", "Attachment not found");

    const { fullPath } = await storageService.getObjectStream(
      attachment.storageKey,
    );
    return {
      fullPath,
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
    };
  }

  static async softDelete(
    projectUuid: string,
    expenseUuid: string,
    actor: { userId?: number; ip?: string },
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const expense = await Expense.findOne({
      where: { uuid: expenseUuid, projectId: project.id },
    });
    if (!expense)
      throw new AppError(404, "EXPENSE_NOT_FOUND", "Expense record not found");

    await expense.destroy();
    await recordAudit({
      userId: actor.userId,
      projectId: project.id,
      entityType: "expense",
      entityId: expense.uuid,
      action: "DELETE",
      before: { purpose: expense.purpose, amount: Number(expense.amount) },
      ipAddress: actor.ip,
    });
  }

  static async bulkCommit(
    projectUuid: string,
    records: Array<{
      date: string;
      category: string;
      purpose: string;
      amount: number;
      mode: string;
      vendor?: string;
      remarks?: string;
    }>,
    actor: { userId?: number; ip?: string },
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    return sequelize.transaction(async (t) => {
      const payload = records.map((r) => ({
        uuid: uuidv4(),
        projectId: project.id,
        expenseDate: r.date,
        category: r.category,
        purpose: r.purpose.trim(),
        amount: Math.round(Number(r.amount) * 100) / 100,
        paymentMode: r.mode || "Bank transfer",
        paymentStatus: "Paid" as const,
        vendorName: r.vendor?.trim() || null,
        remarks: r.remarks?.trim() || "Imported record",
        materialName:
          r.category === "Material Purchase" ? r.purpose.trim() : null,
        createdBy: actor.userId ?? null,
      }));

      await Expense.bulkCreate(payload, { transaction: t });

      await recordAudit({
        userId: actor.userId,
        projectId: project.id,
        entityType: "expense",
        entityId: project.uuid,
        action: "IMPORT",
        after: { importedCount: payload.length },
        ipAddress: actor.ip,
      });

      return { importedCount: payload.length };
    });
  }

  static async buildCsv(
    projectUuid: string,
    filters: ExpenseQueryFilters,
  ): Promise<{ filename: string; csvContent: string }> {
    const project = await this.findProjectOrThrow(projectUuid);
    const { expenses } = await this.list(projectUuid, filters);

    const headers = [
      "Sno",
      "Project",
      "Date",
      "Category",
      "Purpose",
      "Amount INR",
      "Mode of payment",
      "Status",
      "Vendor",
      "Remarks",
      "Attachments",
    ];
    const escapeCsv = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = expenses.map((e, idx) =>
      [
        idx + 1,
        project.name,
        e.expenseDate,
        e.category,
        e.purpose,
        e.amount.toFixed(2),
        e.paymentMode,
        e.paymentStatus,
        e.vendorName ?? "",
        e.remarks ?? "",
        e.attachments.map((a) => a.originalName).join("; "),
      ]
        .map(escapeCsv)
        .join(","),
    );

    const slug = project.name.replace(/\W+/g, "-");
    return {
      filename: `AR-Developers-${slug}-expenses.csv`,
      csvContent:
        "\ufeff" + [headers.map(escapeCsv).join(","), ...rows].join("\r\n"),
    };
  }
}
