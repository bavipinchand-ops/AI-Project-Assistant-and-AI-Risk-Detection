export const TASK_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "COMPLETED"] as const;
export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const BOQ_CATEGORIES = [
  "CIVIL",
  "ELECTRICAL",
  "PLUMBING",
  "FLOORING",
  "PAINTING",
  "WOODWORK",
  "KITCHEN",
  "SANITARY",
  "LABOUR",
  "MISCELLANEOUS",
] as const;
export const MATERIAL_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "ORDERED",
  "PARTIALLY_DELIVERED",
  "DELIVERED",
  "DELAYED",
  "CANCELLED",
] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const PHOTO_CATEGORIES = [
  "FOUNDATION",
  "STRUCTURE",
  "ELECTRICAL",
  "PLUMBING",
  "FLOORING",
  "PAINTING",
  "FINISHING",
  "OTHER",
] as const;
export const ISSUE_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const ISSUE_STATUSES = ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export const EXPENSE_CATEGORIES = [
  "MATERIAL",
  "LABOUR",
  "CONTRACTOR",
  "TRANSPORT",
  "EQUIPMENT",
  "OTHER",
] as const;
export const EXPENSE_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED"] as const;
export const DOCUMENT_CATEGORIES = [
  "CONTRACT",
  "DRAWING",
  "BOQ",
  "INVOICE",
  "RECEIPT",
  "APPROVAL",
  "OTHER",
] as const;
export const PROJECT_STATUSES = ["PLANNING", "IN_PROGRESS", "ON_HOLD", "COMPLETED"] as const;

export type UserLite = { id: string; name: string; email: string };

export type Project = {
  id: string;
  organizationId: string;
  name: string;
  projectType: string;
  location: string;
  description?: string | null;
  startDate: string;
  expectedCompletionDate: string;
  budget: number | string;
  status: string;
  organization?: { id: string; name: string };
  owner?: UserLite | null;
  contractor?: UserLite | null;
  projectManager?: UserLite | null;
};

export type Task = {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  priority: string;
  completionPercent: number;
  startDate?: string | null;
  dueDate?: string | null;
  assignedTo?: UserLite | null;
  phase?: { id: string; name: string } | null;
};

export type BoqItem = {
  id: string;
  item: string;
  category: string;
  unit: string;
  quantity: number | string;
  estimatedRate: number | string;
  estimatedAmount: number | string;
  actualAmount: number | string;
  variance: number | string;
};

export type MaterialRequest = {
  id: string;
  materialName: string;
  quantity: number | string;
  unit?: string | null;
  requiredDate: string;
  priority: string;
  status: string;
  estimatedCost?: number | string | null;
  notes?: string | null;
  requestedBy?: UserLite | null;
};

export type SiteReport = {
  id: string;
  reportDate: string;
  workCompleted: string;
  workersPresent: number;
  materialsReceived?: string | null;
  materialsUsed?: string | null;
  problemsEncountered?: string | null;
  safetyObservations?: string | null;
  notes?: string | null;
  submittedBy?: UserLite | null;
  photos?: Photo[];
};

export type Photo = {
  id: string;
  category: string;
  caption?: string | null;
  takenAt: string;
  fileUrl: string;
  uploadedBy?: Pick<UserLite, "name"> | null;
};

export type Issue = {
  id: string;
  title: string;
  description: string;
  location?: string | null;
  category?: string | null;
  severity: string;
  status: string;
  dueDate?: string | null;
  resolution?: string | null;
  assignedTo?: UserLite | null;
  createdBy?: UserLite | null;
  photos?: Photo[];
};

export type Approval = {
  id: string;
  type: string;
  title: string;
  description?: string | null;
  amount?: number | string | null;
  status: string;
  comment?: string | null;
  createdAt: string;
  decidedAt?: string | null;
  requestedBy?: UserLite | null;
  decidedBy?: UserLite | null;
};

export type Expense = {
  id: string;
  title: string;
  category: string;
  amount: number | string;
  expenseDate: string;
  vendor?: string | null;
  description?: string | null;
  status: string;
  submittedBy?: UserLite | null;
};

export type DocumentItem = {
  id: string;
  name: string;
  category: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploadedBy?: UserLite | null;
};
