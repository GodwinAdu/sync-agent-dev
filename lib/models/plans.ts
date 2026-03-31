export const PLAN_LIMITS: Record<string, { requests: number; collections: number }> = {
  free:       { requests: 100,      collections: 5 },
  starter:    { requests: 5_000,    collections: 20 },
  pro:        { requests: 50_000,   collections: Infinity },
  enterprise: { requests: Infinity, collections: Infinity },
};
