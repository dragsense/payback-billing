import {
  ETicketCategory,
  ETicketPriority,
  ETicketStatus,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

export const TICKET_STATUS_KEYS: Record<ETicketStatus, TranslationKey> = {
  [ETicketStatus.OPEN]: "tickets.status.open",
  [ETicketStatus.IN_PROGRESS]: "tickets.status.in_progress",
  [ETicketStatus.PENDING]: "tickets.status.pending",
  [ETicketStatus.RESOLVED]: "tickets.status.resolved",
  [ETicketStatus.CLOSED]: "tickets.status.closed",
};

export const TICKET_PRIORITY_KEYS: Record<ETicketPriority, TranslationKey> = {
  [ETicketPriority.LOW]: "tickets.priority.low",
  [ETicketPriority.MEDIUM]: "tickets.priority.medium",
  [ETicketPriority.HIGH]: "tickets.priority.high",
  [ETicketPriority.URGENT]: "tickets.priority.urgent",
};

export const TICKET_CATEGORY_KEYS: Record<ETicketCategory, TranslationKey> = {
  [ETicketCategory.GENERAL]: "tickets.category.general",
  [ETicketCategory.TECHNICAL]: "tickets.category.technical",
  [ETicketCategory.BILLING]: "tickets.category.billing",
  [ETicketCategory.ACCOUNT]: "tickets.category.account",
  [ETicketCategory.FEATURE_REQUEST]: "tickets.category.feature_request",
  [ETicketCategory.BUG_REPORT]: "tickets.category.bug_report",
};

export const TICKET_STATUS_VARIANT: Record<
  ETicketStatus,
  "default" | "secondary" | "outline" | "success" | "warning" | "destructive"
> = {
  [ETicketStatus.OPEN]: "default",
  [ETicketStatus.IN_PROGRESS]: "warning",
  [ETicketStatus.PENDING]: "secondary",
  [ETicketStatus.RESOLVED]: "success",
  [ETicketStatus.CLOSED]: "outline",
};
