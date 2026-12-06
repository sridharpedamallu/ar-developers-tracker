export const ENQUIRY_STATUSES = [
  'New',
  'Follow-up Scheduled',
  'Site Visited',
  'Converted',
  'Closed'
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export type ReminderKind = 'overdue' | 'due-today' | 'upcoming' | 'none';

export interface FollowUpEntry {
  uuid: string;
  actionType: 'Created' | 'Call' | 'Site Visit' | 'Note' | 'Snooze' | 'Status Change';
  notes: string | null;
  contactedAt: string | null;
  scheduledNextAt: string | null;
  createdByName: string;
  createdAt: string;
}

export interface Enquiry {
  uuid: string;
  projectUuid: string | null;
  projectName: string | null;
  customerName: string;
  phone: string;
  email: string | null;
  enquiryDate: string;
  interestedUnit: string | null;
  status: EnquiryStatus;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  notes: string | null;
  googleCalendarEventId?: string | null;
  googleCalendarEventLink?: string | null;
  reminderKind: 'overdue' | 'due-today' | 'upcoming' | 'none';
  isDue: boolean;
  followUps?: FollowUpEntry[];
}

export interface ProjectEnquiriesPayload {
  enquiries: Enquiry[];
  kpis: {
    total: number;
    dueOrOverdue: number;
    upcoming: number;
    converted: number;
  };
}

export interface PortfolioEnquiriesSummary {
  totalCount: number;
  dueCount: number;
  dueEnquiries: Enquiry[];
  recentEnquiries: Enquiry[];
}