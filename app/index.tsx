import { useAuth } from "@/providers/AuthContexProvider";
import { sessionRoute } from "@/utils/sessionRoute";
import useSeenOnboarding from "@/hooks/useSeenOnboarding";
import { Redirect } from "expo-router";

export default function Index() {
  const { user, isLoading, isAuthenticated, onboardingHandoff } = useAuth();
  const seen = useSeenOnboarding();

  // Both session restoration and the saved intro decision must finish before redirecting.
  if (isLoading || seen === undefined) {
    return null;
  }

  if (isAuthenticated)
    return <Redirect href={sessionRoute(user, onboardingHandoff)} />;

  if (seen === "true") {
    return <Redirect href="/sign-in" />;
  }

  return <Redirect href="/welcome" />;
}
