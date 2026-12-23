import type { AdminTenantRow, AdminUserRow, AiJobRow, AiUsageRow, ApprovalLinkRow, AuditRow, ContentPlanRow, CreditRow, DesignRow, EmailLogRow, InboxRow, MediaRow, MemberRow, PaymentRow, PostRow, PublishingRow, WaitlistRow } from "@shared/api";
import { createGridSlice } from "./gridSlice";

/** Every server-side grid in the app. Add one line here for a new grid. */
export const grids = {
  posts: createGridSlice<PostRow>("grid/posts", "/app/posts", { sortBy: "id" }),
  approvals: createGridSlice<PostRow>("grid/approvals", "/app/posts", { sortBy: "scheduled_at", sortDir: "ASC", filters: { status: "pending_approval" } }),
  approvalLinks: createGridSlice<ApprovalLinkRow>("grid/approvalLinks", "/app/approval-links", { sortBy: "id" }),
  media: createGridSlice<MediaRow>("grid/media", "/app/media", { sortBy: "id", limit: 24 }),
  mediaPicker: createGridSlice<MediaRow>("grid/mediaPicker", "/app/media", { sortBy: "id", limit: 24 }),
  designs: createGridSlice<DesignRow>("grid/designs", "/app/designs", { sortBy: "updated_at" }),
  jobs: createGridSlice<AiJobRow>("grid/jobs", "/app/ai/jobs", { sortBy: "id" }),
  plans: createGridSlice<ContentPlanRow>("grid/plans", "/app/plans", { sortBy: "id" }),
  inbox: createGridSlice<InboxRow>("grid/inbox", "/app/inbox", { sortBy: "commented_at", filters: { status: "open" } }),
  members: createGridSlice<MemberRow>("grid/members", "/app/members", { sortBy: "name", sortDir: "ASC" }),
  credits: createGridSlice<CreditRow>("grid/credits", "/app/billing/credits", { sortBy: "id" }),
  adminTenants: createGridSlice<AdminTenantRow>("grid/adminTenants", "/admin/tenants", { sortBy: "created_at" }),
  adminUsers: createGridSlice<AdminUserRow>("grid/adminUsers", "/admin/users", { sortBy: "created_at" }),
  adminWaitlist: createGridSlice<WaitlistRow>("grid/adminWaitlist", "/admin/waitlist", { sortBy: "created_at" }),
  adminPublishing: createGridSlice<PublishingRow>("grid/adminPublishing", "/admin/publishing", { sortBy: "id" }),
  adminAi: createGridSlice<AiUsageRow>("grid/adminAi", "/admin/ai-usage", { sortBy: "id" }),
  adminPayments: createGridSlice<PaymentRow>("grid/adminPayments", "/admin/payments", { sortBy: "id" }),
  adminEmails: createGridSlice<EmailLogRow>("grid/adminEmails", "/admin/emails", { sortBy: "id", limit: 50 }),
  adminAudit: createGridSlice<AuditRow>("grid/adminAudit", "/admin/audit", { sortBy: "id", limit: 50 }),
};

export type GridKey = keyof typeof grids;
export const gridReducers = Object.fromEntries(Object.entries(grids).map(([k, g]) => [k, g.reducer])) as { [K in GridKey]: (typeof grids)[K]["reducer"] };
