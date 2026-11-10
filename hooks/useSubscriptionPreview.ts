// Reads the shared session-only Subscription store.
import { SubscriptionPreviewContext } from "@/providers/SubscriptionPreviewProvider";
import { useContext } from "react";
export function useSubscriptionPreview() {
  const context = useContext(SubscriptionPreviewContext);
  if (!context)
    throw new Error(
      "useSubscriptionPreview must be used within SubscriptionPreviewProvider",
    );
  return context;
}
