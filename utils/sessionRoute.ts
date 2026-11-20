import type { User } from "@/types/User";
// Website DashboardLayout requires these profile fields. Account existence alone is insufficient.
export function onboardingComplete(user: Partial<User> | null | undefined) {
  return (
    !!user?.userId &&
    [user.phone, user.country, user.currency].every(
      (value) => typeof value === "string" && !!value.trim(),
    )
  );
}
export function sessionRoute(
  user: Partial<User> | null | undefined,
  handoff = false,
) {
  if (!user?.userId) return "/sign-in" as const;
  if (!onboardingComplete(user)) return "/onboarding" as const;
  return handoff ? ("/get-started" as const) : ("/(tabs)/home" as const);
}
