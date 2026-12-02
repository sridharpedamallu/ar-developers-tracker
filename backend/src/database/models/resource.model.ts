import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { Project } from './project.model';

interface ResourceAttributes {
  id: number;
  uuid: string;
  projectId: number;
  title: string;
  category: string;
  documentDate: string;
  versionRef: string | null;
  notes: string | null;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: string;
  storageKey: string;
  uploadedBy: number | null;
  deletedAt: Date | null;
}

export class Resource
  extends Model<
    ResourceAttributes,
    Optional<ResourceAttributes, 'id' | 'versionRef' | 'notes' | 'storageProvider' | 'uploadedBy' | 'deletedAt'>
  >
  implements ResourceAttributes
{
  declare id: number;
  declare uuid: string;
  declare projectId: number;
  declare title: string;
  declare category: string;
  declare documentDate: string;
  declare versionRef: string | null;
  declare notes: string | null;
  declare originalName: string;
  declare mimeType: string;
  declare fileSize: number;
  declare storageProvider: string;
  declare storageKey: string;
  declare uploadedBy: number | null;
  declare deletedAt: Date | null;
}

Resource.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    projectId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'project_id' },
    title: { type: DataTypes.STRING(200), allowNull: false },
    category: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'House Plan / Architectural'
    },
    documentDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'document_date' },
    versionRef: { type: DataTypes.STRING(120), allowNull: true, field: 'version_ref' },
    notes: { type: DataTypes.TEXT, allowNull: true },
    originalName: { type: DataTypes.STRING(255), allowNull: false, field: 'original_name' },
    mimeType: { type: DataTypes.STRING(120), allowNull: false, field: 'mime_type' },
    fileSize: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'file_size' },
    storageProvider: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'local', field: 'storage_provider' },
    storageKey: { type: DataTypes.STRING(255), allowNull: false, field: 'storage_key' },
    uploadedBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'uploaded_by' },
    deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' }
  },
  {
    sequelize,
    tableName: 'resources',
    underscored: true,
    paranoid: true,
    deletedAt: 'deleted_at'
  }
);

Project.hasMany(Resource, { foreignKey: 'project_id', as: 'resources' });
Resource.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });