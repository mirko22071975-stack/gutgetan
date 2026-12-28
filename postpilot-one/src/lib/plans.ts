/**
 * Tarif-Grenzen – zentral und später flexibel anpassbar (z. B. aus der Datenbank).
 * Es gibt bewusst KEINE Zahlungsabwicklung: Abonnements werden erst nach ausdrücklicher Freigabe umgesetzt.
 * Solange PLAN_LIMITS_ENFORCED nicht "true" ist, werden Grenzen nur angezeigt, nicht erzwungen.
 */
export interface PlanLimits {
  label: string;
  projects: number;
  socialAccounts: number;
  publishesPerMonth: number;
  aiFeatures: "basic" | "extended";
  contentMemory: boolean;
}

export const PLANS: Record<string, PlanLimits> = {
  free: { label: "Free", projects: 1, socialAccounts: 3, publishesPerMonth: 30, aiFeatures: "basic", contentMemory: false },
  pro: { label: "Pro", projects: 20, socialAccounts: 25, publishesPerMonth: 1000, aiFeatures: "extended", contentMemory: true },
  business: { label: "Business", projects: 200, socialAccounts: 200, publishesPerMonth: 10000, aiFeatures: "extended", contentMemory: true },
};

export function limitsEnforced(): boolean {
  return process.env.PLAN_LIMITS_ENFORCED === "true";
}

export function planOf(plan: string): PlanLimits {
  return PLANS[plan] ?? PLANS.free;
}
