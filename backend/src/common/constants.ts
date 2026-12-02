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
export type MaterialUnit = (typeof MATERIAL_UNITS)[number];

export const PROJECT_STATUSES = ['Upcoming', 'In Progress', 'Completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const OVERALL_BUDGET_KEY = '__OVERALL__';

export const ENQUIRY_STATUSES = [
  'New',
  'Follow-up Scheduled',
  'Site Visited',
  'Converted',
  'Closed'
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const FOLLOW_UP_ACTION_TYPES = [
  'Created',
  'Call',
  'Site Visit',
  'Note',
  'Snooze',
  'Status Change'
] as const;

export type FollowUpActionType = (typeof FOLLOW_UP_ACTION_TYPES)[number];

export const VENDOR_TYPES = [
  'Material supplier',
  'Labour contractor',
  'Equipment rental',
  'Transport',
  'Professional service',
  'Other'
] as const;

export type VendorType = (typeof VENDOR_TYPES)[number];

export const RESOURCE_CATEGORIES = [
  'House Plan / Architectural',
  'Structural Drawing',
  'Site Document / Land Record',
  'Approval / Permit',
  'Agreement / Contract',
  'BOQ / Estimate',
  'Site Photo / Render',
  'Other'
] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];