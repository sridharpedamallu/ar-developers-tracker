import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';

export type RoleName = 'Admin' | 'Staff';

interface RoleAttributes {
  id: number;
  name: RoleName;
  description: string | null;
}

export class Role extends Model<RoleAttributes, Optional<RoleAttributes, 'id' | 'description'>> implements RoleAttributes {
  declare id: number;
  declare name: RoleName;
  declare description: string | null;
}

Role.init({
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(255), allowNull: true }
}, {
  sequelize,
  tableName: 'roles',
  underscored: true
});

interface UserAttributes {
  id: number;
  uuid: string;
  name: string;
  email: string;
  passwordHash: string;
  roleId: number;
  isActive: boolean;
  lastLoginAt: Date | null;
}

export class User extends Model<UserAttributes, Optional<UserAttributes, 'id' | 'isActive' | 'lastLoginAt'>> implements UserAttributes {
  declare id: number;
  declare uuid: string;
  declare name: string;
  declare email: string;
  declare passwordHash: string;
  declare roleId: number;
  declare isActive: boolean;
  declare lastLoginAt: Date | null;
  declare readonly role?: Role;
}

User.init({
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(160), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
  roleId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'role_id' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
  lastLoginAt: { type: DataTypes.DATE, allowNull: true, field: 'last_login_at' }
}, {
  sequelize,
  tableName: 'users',
  underscored: true
});

interface RefreshTokenAttributes {
  id: number;
  userId: number;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  userAgent: string | null;
  ipAddress: string | null;
}

export class RefreshToken extends Model<RefreshTokenAttributes, Optional<RefreshTokenAttributes, 'id' | 'revokedAt' | 'userAgent' | 'ipAddress'>> implements RefreshTokenAttributes {
  declare id: number;
  declare userId: number;
  declare tokenHash: string;
  declare expiresAt: Date;
  declare revokedAt: Date | null;
  declare userAgent: string | null;
  declare ipAddress: string | null;
}

RefreshToken.init({
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'user_id' },
  tokenHash: { type: DataTypes.CHAR(64), allowNull: false, unique: true, field: 'token_hash' },
  expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' },
  revokedAt: { type: DataTypes.DATE, allowNull: true, field: 'revoked_at' },
  userAgent: { type: DataTypes.STRING(255), allowNull: true, field: 'user_agent' },
  ipAddress: { type: DataTypes.STRING(64), allowNull: true, field: 'ip_address' }
}, {
  sequelize,
  tableName: 'refresh_tokens',
  underscored: true
});

interface AuditLogAttributes {
  id: number;
  userId: number | null;
  projectId: number | null;
  entityType: string;
  entityId: string;
  action: string;
  beforeJson: unknown;
  afterJson: unknown;
  ipAddress: string | null;
}

export class AuditLog extends Model<AuditLogAttributes, Optional<AuditLogAttributes, 'id' | 'userId' | 'projectId' | 'beforeJson' | 'afterJson' | 'ipAddress'>> implements AuditLogAttributes {
  declare id: number;
  declare userId: number | null;
  declare projectId: number | null;
  declare entityType: string;
  declare entityId: string;
  declare action: string;
  declare beforeJson: unknown;
  declare afterJson: unknown;
  declare ipAddress: string | null;
}

AuditLog.init({
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'user_id' },
  projectId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'project_id' },
  entityType: { type: DataTypes.STRING(64), allowNull: false, field: 'entity_type' },
  entityId: { type: DataTypes.STRING(64), allowNull: false, field: 'entity_id' },
  action: { type: DataTypes.STRING(32), allowNull: false },
  beforeJson: { type: DataTypes.JSON, allowNull: true, field: 'before_json' },
  afterJson: { type: DataTypes.JSON, allowNull: true, field: 'after_json' },
  ipAddress: { type: DataTypes.STRING(64), allowNull: true, field: 'ip_address' }
}, {
  sequelize,
  tableName: 'audit_logs',
  underscored: true,
  updatedAt: false
});

Role.hasMany(User, { foreignKey: 'role_id', as: 'users' });
User.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });
User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });