export type AdminRole =
  | 'Super Admin'
  | 'Administrator'
  | 'Admin'
  | 'Manager'
  | 'Sales Executive'
  | 'Consultant'
  | 'Finance Manager'
  | 'Content Manager';

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  department?: string;
  active: boolean;
  twoFactorEnabled?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CmsConfig {
  mode: 'live' | 'draft';
  published?: boolean;
  logoText: string;
  companyName: string;
  tagline: string;
  navLinks?: string[];
  headerCtaLabel?: string;
  heroEyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroTertiaryCta: string;
  heroVisualUrl: string;
  founderImageUrl?: string;
  heroBgUrl?: string;
  heavyMachineryNote?: string;
  packagesHeading: string;
  packagesSubtitle: string;
  footerEmail: string;
  footerPhone: string;
  footerAddress: string;
  footerWhatsapp: string;
  socialFacebook?: string;
  socialLinkedin?: string;
  socialInstagram?: string;
  socialYoutube?: string;
  privacyPolicyUrl?: string;
  termsUrl?: string;
  calendlyUrl: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface CmsRevision {
  id: string;
  versionLabel: string;
  snapshot: CmsConfig;
  createdBy: string;
  createdByEmail?: string;
  createdAt?: unknown;
}

export interface ConsultingPackage {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description?: string;
  tier: 'silver' | 'gold' | 'platinum' | 'custom';
  price: number;
  promoPrice?: number;
  depositAmount?: number;
  leadIn?: string;
  features: string[];
  ctaLabel: string;
  imageUrl?: string;
  upgradeTo?: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  iconKey: string;
  imageUrl?: string;
  price?: number;
  published?: boolean;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface ManufacturingLine {
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  imageUrl: string;
  iconKey: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  uid?: string;
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  companyName?: string;
  businessInterests?: string;
  investmentBudget?: string;
  selectedPackage?: string;
  assignedConsultantId?: string;
  assignedConsultantName?: string;
  internalNotes?: string;
  status: 'Active' | 'Inactive' | 'Pending';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Converted'
  | 'Lost';

export interface Lead {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  source:
    | 'Contact Form'
    | 'Book Consultation'
    | 'Product Sourcing'
    | 'Package Inquiry'
    | 'WhatsApp'
    | 'Business Opportunity'
    | 'Manufacturing Line';
  message?: string;
  status: LeadStatus;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  assignedToId?: string;
  assignedToName?: string;
  followUpDate?: string;
  notes?: string;
  convertedCustomerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  customerId?: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  consultantId?: string;
  consultantName?: string;
  scheduledAt: string;
  timezone: string;
  topic?: string;
  meetingLink?: string;
  calendlyEventUrl?: string;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Rescheduled' | 'Cancelled';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProjectStatus =
  | 'New'
  | 'Under Review'
  | 'Planning'
  | 'Sourcing'
  | 'Supplier Verification'
  | 'Negotiation'
  | 'Production'
  | 'Quality Control'
  | 'Shipping'
  | 'Completed'
  | 'On Hold';

export interface Project {
  id: string;
  title: string;
  customerId?: string;
  customerUid?: string;
  customerName: string;
  packageName?: string;
  consultantId?: string;
  consultantName?: string;
  teamMembers?: string[];
  status: ProjectStatus;
  progressPercent: number;
  deadline?: string;
  milestones?: string[];
  documentLinks?: string[];
  internalNotes?: string;
  clientUpdate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SourcingRequest {
  id: string;
  requestCode: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  productName: string;
  productImageUrl?: string;
  description?: string;
  requiredQuantity: string;
  specifications?: string;
  targetPrice?: string;
  destinationCountry: string;
  destinationPort?: string;
  expectedDeliveryDate?: string;
  customerBudget?: string;
  sourcingManagerName?: string;
  assignedSupplierName?: string;
  supplierQuotes?: string[];
  quotedPrice?: string;
  quotationDocUrl?: string;
  negotiationNotes?: string;
  status: 'New' | 'Reviewing' | 'Sourcing' | 'Quoted' | 'Approved' | 'Completed' | 'Cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supplier {
  id: string;
  companyName: string;
  contactName: string;
  email?: string;
  phone?: string;
  country: string;
  factoryAddress?: string;
  categories?: string[];
  rating?: number;
  verificationDocNote?: string;
  communicationNotes?: string;
  quotationHistory?: string[];
  status: 'New' | 'Under Verification' | 'Verified' | 'Rejected' | 'Inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TranslationRate {
  id: string;
  serviceType: string;
  rateAmount: number;
  unit: 'hour' | 'day';
  description?: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface TranslationRequest {
  id: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  serviceType: string;
  hoursOrDays: number;
  unitRate?: number;
  totalAmount: number;
  quoteAmount?: number;
  scheduledDate?: string;
  translatorName?: string;
  documentUrl?: string;
  notes?: string;
  paymentStatus: 'Pending' | 'Paid' | 'Partial';
  status: 'New' | 'Assigned' | 'In Progress' | 'Completed' | 'Cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  transactionId: string;
  idempotencyKey: string;
  customerId?: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  packageName?: string;
  provider: 'Stripe' | 'PayPal' | 'ACH Bank Transfer';
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: 'Pending' | 'Successful' | 'Failed' | 'Partially Paid' | 'Refunded';
  invoiceNumber?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  packageName: string;
  subtotal?: number;
  taxAmount?: number;
  feeAmount?: number;
  totalAmount: number;
  paidAmount?: number;
  status: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Refunded';
  dueDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContractRecord {
  id: string;
  contractNumber: string;
  title: string;
  type: 'Consulting Agreement' | 'Service Agreement' | 'Procurement Agreement';
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  termsSummary?: string;
  signedDocUrl?: string;
  status: 'Draft' | 'Sent' | 'Signed' | 'Archived';
  signedByName?: string;
  signedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt?: string;
  content: string;
  imageUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  status: 'Draft' | 'Scheduled' | 'Published';
  publishedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationLog {
  id: string;
  channel: 'Email' | 'WhatsApp';
  templateType: string;
  recipientName?: string;
  recipientAddress: string;
  subject: string;
  message?: string;
  deliveryStatus: 'Queued' | 'Sent' | 'Delivered' | 'Failed';
  sentBy?: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetCollection: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface SystemSettings {
  companyLegalName?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyAddress?: string;
  logoUrl?: string;
  taxRatePercent: number;
  processingFeeFlat: number;
  currency: string;
  language?: string;
  emailProvider?: string;
  stripeEnabled: boolean;
  paypalEnabled: boolean;
  achEnabled: boolean;
  calendlyUrl: string;
  zoomDefaultLink: string;
  whatsappBusinessNumber: string;
  requireAdmin2FA: boolean;
  notifyNewLead?: boolean;
  notifyPayment?: boolean;
  notifyAppointment?: boolean;
  updatedAt?: unknown;
}
