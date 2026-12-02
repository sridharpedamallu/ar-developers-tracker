export type ProjectStatus = 'Upcoming' | 'In Progress' | 'Completed';

export const EXPENSE_CATEGORIES = [
  'Material Purchase',
  'Labour',
  'Equipment',
  'Transport',
  'Contractor',
  'Permits & Fees',
  'Utilities',
  'Food & Accommodation',
  'Repairs & Maintenance',
  'Other'
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Project {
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
  monthlyBudget: number;
  categoryBudgets: Partial<Record<ExpenseCategory, number>>;
}

export interface PortfolioPayload {
  projects: Project[];
  ongoingAndUpcoming: Project[];
  completed: Project[];
  counts: {
    total: number;
    ongoingAndUpcoming: number;
    completed: number;
  };
}

export interface ProjectUpsertPayload {
  code?: string;
  name: string;
  location?: string | null;
  phase?: string | null;
  description?: string | null;
  status: ProjectStatus;
  startDate?: string | null;
  expectedCompletionDate?: string | null;
  actualCompletionDate?: string | null;
  notes?: string | null;
  monthlyBudget?: number;
}