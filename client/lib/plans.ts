export const planIds = ["free", "pro", "agency"] as const;

export type PlanId = (typeof planIds)[number];

export const planPrices: Record<PlanId, number> = {
  free: 0,
  pro: 29,
  agency: 79,
};
