import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import { ProjectStatus } from '../../common/constants';

interface ProjectAttributes {
  id: number;
  uuid: string;
  code: string;
  name: string;
  location: string | null;
  phase: string | null;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  expectedCompletionDate: string | null;
  actualCompletionDate: string | null;
  notes: string | null;
  createdBy: number | null;
  deletedAt: Date | null;
}

export class Project
  extends Model<
    ProjectAttributes,
    Optional<
      ProjectAttributes,
      | 'id'
      | 'location'
      | 'phase'
      | 'description'
      | 'startDate'
      | 'expectedCompletionDate'
      | 'actualCompletionDate'
      | 'notes'
      | 'createdBy'
      | 'deletedAt'
    >
  >
  implements ProjectAttributes
{
  declare id: number;
  declare uuid: string;
  declare code: string;
  declare name: string;
  declare location: string | null;
  declare phase: string | null;
  declare description: string | null;
  declare status: ProjectStatus;
  declare startDate: string | null;
  declare expectedCompletionDate: string | null;
  declare actualCompletionDate: string | null;
  declare notes: string | null;
  declare createdBy: number | null;
  declare deletedAt: Date | null;
  declare readonly budgets?: ProjectBudget[];
}

Project.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    location: { type: DataTypes.STRING(255), allowNull: true },
    phase: { type: DataTypes.STRING(80), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM('Upcoming', 'In Progress', 'Completed'),
      allowNull: false,
      defaultValue: 'In Progress'
    },
    startDate: { type: DataTypes.DATEONLY, allowNull: true, field: 'start_date' },
    expectedCompletionDate: { type: DataTypes.DATEONLY, allowNull: true, field: 'expected_completion_date' },
    actualCompletionDate: { type: DataTypes.DATEONLY, allowNull: true, field: 'actual_completion_date' },
    notes: { type: DataTypes.TEXT, allowNull: true },
    createdBy: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'created_by' },
    deletedAt: { type: DataTypes.DATE, allowNull: true, field: 'deleted_at' }
  },
  {
    sequelize,
    tableName: 'projects',
    underscored: true,
    paranoid: true,
    deletedAt: 'deleted_at'
  }
);

interface ProjectBudgetAttributes {
  id: number;
  projectId: number;
  category: string;
  monthlyLimit: number;
}

export class ProjectBudget
  extends Model<ProjectBudgetAttributes, Optional<ProjectBudgetAttributes, 'id'>>
  implements ProjectBudgetAttributes
{
  declare id: number;
  declare projectId: number;
  declare category: string;
  declare monthlyLimit: number;
}

ProjectBudget.init(
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    projectId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'project_id' },
    category: { type: DataTypes.STRING(64), allowNull: false, defaultValue: '__OVERALL__' },
    monthlyLimit: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0, field: 'monthly_limit' }
  },
  {
    sequelize,
    tableName: 'project_budgets',
    underscored: true
  }
);

Project.hasMany(ProjectBudget, { foreignKey: 'project_id', as: 'budgets' });
ProjectBudget.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });