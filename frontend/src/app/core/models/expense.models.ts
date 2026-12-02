import { ExpenseCategory } from './project.models';

export const PAYMENT_MODES = ['UPI', 'Cash', 'Bank transfer', 'Cheque', 'Credit', 'Other'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAYMENT_STATUSES = ['Paid', 'Pending'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const MATERIAL_UNITS = [
  'Bags',
  'Kg',
  'Tonnes',
  'Nos',
  'Cubic feet',
  'Cubic metres',
  'Litres',
  'Metres',
  'Sq. ft.',
  'Other'
] as const;

export interface ExpenseAttachment {
  uuid: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
}

export interface Expense {
  uuid: string;
  expenseDate: string;
  category: ExpenseCategory;
  purpose: string;
  amount: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  vendorName: string | null;
  remarks: string | null;
  materialName: string | null;
  quantity: number | null;
  unit: string | null;
  unitRate: number | null;
  isTotalOverridden: boolean;
  attachments: ExpenseAttachment[];
}

export interface ExpenseListResponse {
  expenses: Expense[];
  summary: {
    count: number;
    totalAmount: number;
    projectTotalCount: number;
  };
  availableMonths: string[];
}

export interface ImportPreviewPayload {
  headers: string[];
  rows: string[][];
  suggestedMapping: {
    dateCol: string;
    purposeCol: string;
    amountCol: string;
    categoryCol: string;
    modeCol: string;
    vendorCol: string;
    remarksCol: string;
  };
}