/** Matches DB `tickets_status_enum` (Payback). */
export enum ETicketStatus {
  OPEN = "open",
  IN_PROGRESS = "in_progress",
  PENDING = "pending",
  RESOLVED = "resolved",
  CLOSED = "closed",
}

/** Matches DB `tickets_priority_enum` (Payback). */
export enum ETicketPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  URGENT = "urgent",
}

/** Matches DB `tickets_category_enum` (Payback). */
export enum ETicketCategory {
  GENERAL = "general",
  TECHNICAL = "technical",
  BILLING = "billing",
  ACCOUNT = "account",
  FEATURE_REQUEST = "feature_request",
  BUG_REPORT = "bug_report",
}
