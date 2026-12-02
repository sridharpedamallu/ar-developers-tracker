import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { Project } from './project.model';
import { PaymentStatus } from '../../common/constants';

interface ExpenseAttributes {
  id: number;
  uuid: string;
  projectId: number;
  vendorId: number | null;
  vendorName: string | null;
  expenseDate: string;
  category: string;
  purpose: string;
  amount: number;
  paymentMode: string;
  paymentStatus: PaymentStatus;
  remarks: string | null;
  materialName: string | null;
  quantity: number | null;
  unit: string | null;
  unitRate: number | null;
  isTotalOverridden: boolean;
  createdBy: number | null;
  deletedAt: Date | null;
}

export class Expense
  extends Model<
    ExpenseAttributes,
    Optional<
      ExpenseAttributes,
      | 'id'
      | 'vendorId'
      | 'vendorName'
      | 'remarks'
      | 'materialName'
      | 'quantity'
      | 'unit'
      | 'unitRate'
      | 'isTotalOverridden'
      | 'createdBy'
      | 'deletedAt'
    >
  >
  implements ExpenseAttributes
{
  declare id: number;
  declare uuid: string;
  declare projectId: number;
  declare vendorId: number | null;
  declare vendorName: string | null;
  declare expenseDate: string;
  declare category: string;
  declare purpose: string;
  declare amount: number;
  declare paymentMode: string;
  declare paymentStatus: PaymentStatus;
  declare remarks: string | null;
  declare materialName: string | null;
  declare quantity: number | null;
  declare unit: string | null;
  declare unitRate: number | null;
  declare isTotalOverridden: boolean;
  declare createdBy: number | null;
  declare deletedAt: Date | null;
  declare readonly attachments?: ExpenseAttachment[];
}

Expense.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    projectId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'project_id' },
    vendorId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'vendor_id' },
    vendorName: { type: DataTypes.STRING(160), allowNull: true, field: 'vendor_name' },
    expenseDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'expense_date' },
    category: { type: DataTypes.STRING(64), allowNull: false },
    purpose: { type: DataTypes.STRING(255), allowNull: false },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    paymentMode: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'UPI', field: 'payment_mode' },
    paymentStatus: {
      type: DataTypes.ENUM('Paid', 'Pending'),
      allowNull: false,
      defaultValue: 'Paid',
      field: 'payment_status'
    },
    remarks: { type: DataTypes.TEXT, allowNull: true },
    materialName: { type: DataTypes.STRING(160), allowNull: true, field: 'material_name' },
    quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    unit: { type: DataTypes.STRING(40), allowNull: true },
    unitRate: { type: DataTypes.DECIMAL(14, 2), allowNull: true, field: 'unit_rate' },
    isTotalOverridden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_total_overridden' },
    createdBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'created_by' },
    deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' }
  },
  {
    sequelize,
    tableName: 'expenses',
    underscored: true,
    paranoid: true,
    deletedAt: 'deleted_at'
  }
);

interface ExpenseAttachmentAttributes {
  id: number;
  uuid: string;
  expenseId: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: string;
  storageKey: string;
  uploadedBy: number | null;
}

export class ExpenseAttachment
  extends Model<ExpenseAttachmentAttributes, Optional<ExpenseAttachmentAttributes, 'id' | 'storageProvider' | 'uploadedBy'>>
  implements ExpenseAttachmentAttributes
{
  declare id: number;
  declare uuid: string;
  declare expenseId: number;
  declare originalName: string;
  declare mimeType: string;
  declare fileSize: number;
  declare storageProvider: string;
  declare storageKey: string;
  declare uploadedBy: number | null;
}

ExpenseAttachment.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    expenseId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'expense_id' },
    originalName: { type: DataTypes.STRING(255), allowNull: false, field: 'original_name' },
    mimeType: { type: DataTypes.STRING(120), allowNull: false, field: 'mime_type' },
    fileSize: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'file_size' },
    storageProvider: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'local', field: 'storage_provider' },
    storageKey: { type: DataTypes.STRING(255), allowNull: false, field: 'storage_key' },
    uploadedBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'uploaded_by' }
  },
  {
    sequelize,
    tableName: 'expense_attachments',
    underscored: true
  }
);

Project.hasMany(Expense, { foreignKey: 'project_id', as: 'expenses' });
Expense.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });
Expense.hasMany(ExpenseAttachment, { foreignKey: 'expense_id', as: 'attachments' });
ExpenseAttachment.belongsTo(Expense, { foreignKey: 'expense_id', as: 'expense' });