export const VENDOR_TYPES = [
  'Material supplier',
  'Labour contractor',
  'Equipment rental',
  'Transport',
  'Professional service',
  'Other'
] as const;

export type VendorType = (typeof VENDOR_TYPES)[number];

export interface Vendor {
  uuid: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  vendorType: VendorType;
  address: string | null;
  remarks: string | null;
  projectSpend: number;
  totalSpend: number;
}

export interface VendorListResponse {
  vendors: Vendor[];
  totalDirectoryCount: number;
}