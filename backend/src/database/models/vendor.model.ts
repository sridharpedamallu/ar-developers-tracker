import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { Expense } from './expense.model';

interface VendorAttributes {
  id: number;
  uuid: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  vendorType: string;
  address: string | null;
  remarks: string | null;
  createdBy: number | null;
  deletedAt: Date | null;
}

export class Vendor
  extends Model<
    VendorAttributes,
    Optional<
      VendorAttributes,
      'id' | 'contactPerson' | 'phone' | 'email' | 'gstin' | 'address' | 'remarks' | 'createdBy' | 'deletedAt'
    >
  >
  implements VendorAttributes
{
  declare id: number;
  declare uuid: string;
  declare name: string;
  declare contactPerson: string | null;
  declare phone: string | null;
  declare email: string | null;
  declare gstin: string | null;
  declare vendorType: string;
  declare address: string | null;
  declare remarks: string | null;
  declare createdBy: number | null;
  declare deletedAt: Date | null;
}

Vendor.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(160), allowNull: false },
    contactPerson: { type: DataTypes.STRING(120), allowNull: true, field: 'contact_person' },
    phone: { type: DataTypes.STRING(40), allowNull: true },
    email: { type: DataTypes.STRING(160), allowNull: true },
    gstin: { type: DataTypes.STRING(20), allowNull: true },
    vendorType: {
      type: DataTypes.STRING(64),
      allowNull: false,
      defaultValue: 'Material supplier',
      field: 'vendor_type'
    },
    address: { type: DataTypes.TEXT, allowNull: true },
    remarks: { type: DataTypes.TEXT, allowNull: true },
    createdBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'created_by' },
    deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' }
  },
  {
    sequelize,
    tableName: 'vendors',
    underscored: true,
    paranoid: true,
    deletedAt: 'deleted_at'
  }
);

Vendor.hasMany(Expense, { foreignKey: 'vendor_id', as: 'expenses' });
Expense.belongsTo(Vendor, { foreignKey: 'vendor_id', as: 'vendor' });