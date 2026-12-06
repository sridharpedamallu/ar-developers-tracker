import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../connection";
import { Project } from "./project.model";
import { User } from "./index";
import { EnquiryStatus, FollowUpActionType } from "../../common/constants";

interface EnquiryAttributes {
  id: number;
  uuid: string;
  projectId: number;
  customerName: string;
  phone: string;
  email: string | null;
  enquiryDate: string;
  interestedUnit: string | null;
  status: EnquiryStatus;
  nextFollowUpAt: Date | null;
  lastContactedAt: Date | null;
  notes: string | null;
  createdBy: number | null;
  deletedAt: Date | null;
  googleCalendarEventId: string | null;
  googleCalendarEventLink: string | null;
}

export class Enquiry
  extends Model<
    EnquiryAttributes,
    Optional<
      EnquiryAttributes,
      | "id"
      | "email"
      | "interestedUnit"
      | "nextFollowUpAt"
      | "lastContactedAt"
      | "notes"
      | "createdBy"
      | "deletedAt"
      | 'googleCalendarEventId'
      | 'googleCalendarEventLink'
    >
  >
  implements EnquiryAttributes
{
  declare id: number;
  declare uuid: string;
  declare projectId: number;
  declare customerName: string;
  declare phone: string;
  declare email: string | null;
  declare enquiryDate: string;
  declare interestedUnit: string | null;
  declare status: EnquiryStatus;
  declare nextFollowUpAt: Date | null;
  declare lastContactedAt: Date | null;
  declare notes: string | null;
  declare createdBy: number | null;
  declare deletedAt: Date | null;
  declare readonly project?: Project;
  declare readonly followUps?: EnquiryFollowUp[];
  declare googleCalendarEventId: string | null;
  declare googleCalendarEventLink: string | null;
}

Enquiry.init(
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    projectId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      field: "project_id",
    },
    customerName: {
      type: DataTypes.STRING(150),
      allowNull: false,
      field: "customer_name",
    },
    phone: { type: DataTypes.STRING(40), allowNull: false },
    email: { type: DataTypes.STRING(160), allowNull: true },
    enquiryDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "enquiry_date",
    },
    interestedUnit: {
      type: DataTypes.STRING(200),
      allowNull: true,
      field: "interested_unit",
    },
    status: {
      type: DataTypes.ENUM(
        "New",
        "Follow-up Scheduled",
        "Site Visited",
        "Converted",
        "Closed",
      ),
      allowNull: false,
      defaultValue: "Follow-up Scheduled",
    },
    nextFollowUpAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "next_follow_up_at",
    },
    lastContactedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "last_contacted_at",
    },
    notes: { type: DataTypes.TEXT, allowNull: true },
    createdBy: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "created_by",
    },
    deletedAt: { type: DataTypes.DATE, allowNull: true, field: "deleted_at" },
    googleCalendarEventId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "google_calendar_event_id",
    },
    googleCalendarEventLink: {
      type: DataTypes.STRING(512),
      allowNull: true,
      field: "google_calendar_event_link",
    },
  },
  {
    sequelize,
    tableName: "enquiries",
    underscored: true,
    paranoid: true,
    deletedAt: "deleted_at",
  },
);

interface EnquiryFollowUpAttributes {
  id: number;
  uuid: string;
  enquiryId: number;
  actionType: FollowUpActionType;
  notes: string | null;
  contactedAt: Date | null;
  scheduledNextAt: Date | null;
  createdBy: number | null;
  createdAt?: Date;
}

export class EnquiryFollowUp
  extends Model<
    EnquiryFollowUpAttributes,
    Optional<
      EnquiryFollowUpAttributes,
      | "id"
      | "notes"
      | "contactedAt"
      | "scheduledNextAt"
      | "createdBy"
      | "createdAt"
    >
  >
  implements EnquiryFollowUpAttributes
{
  declare id: number;
  declare uuid: string;
  declare enquiryId: number;
  declare actionType: FollowUpActionType;
  declare notes: string | null;
  declare contactedAt: Date | null;
  declare scheduledNextAt: Date | null;
  declare createdBy: number | null;
  declare readonly createdAt: Date;
  declare readonly author?: User;
}

EnquiryFollowUp.init(
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    uuid: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
    enquiryId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      field: "enquiry_id",
    },
    actionType: {
      type: DataTypes.ENUM(
        "Created",
        "Call",
        "Site Visit",
        "Note",
        "Snooze",
        "Status Change",
      ),
      allowNull: false,
      defaultValue: "Note",
      field: "action_type",
    },
    notes: { type: DataTypes.TEXT, allowNull: true },
    contactedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "contacted_at",
    },
    scheduledNextAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "scheduled_next_at",
    },
    createdBy: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "created_by",
    },
  },
  {
    sequelize,
    tableName: "enquiry_follow_ups",
    underscored: true,
    updatedAt: false,
  },
);

Project.hasMany(Enquiry, { foreignKey: "project_id", as: "enquiries" });
Enquiry.belongsTo(Project, { foreignKey: "project_id", as: "project" });
Enquiry.hasMany(EnquiryFollowUp, { foreignKey: "enquiry_id", as: "followUps" });
EnquiryFollowUp.belongsTo(Enquiry, { foreignKey: "enquiry_id", as: "enquiry" });
EnquiryFollowUp.belongsTo(User, { foreignKey: "created_by", as: "author" });
