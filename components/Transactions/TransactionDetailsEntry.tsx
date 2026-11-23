// Keep heavy saved-detail imports behind the first lightweight native shell frames.
import TransactionDetailsLoading from "./TransactionDetailsLoading";
import { useIsFocused } from "@react-navigation/native";
import { useRouter, type Href } from "expo-router";
import { useEffect, useState, type ComponentType } from "react";

export default function TransactionDetailsEntry({
  title,
  fallback,
  load,
}: {
  title: string;
  fallback: Href;
  load: () => ComponentType;
}) {
  const router = useRouter();
  const focused = useIsFocused();
  const [Screen, setScreen] = useState<ComponentType | null>(null);
  const [error, setError] = useState<Error | undefined>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!focused || Screen) return;
    let active = true;
    setError(undefined);
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!active) return;
        try {
          const Content = load();
          if (active) setScreen(() => Content);
        } catch {
          if (active)
            setError(new Error("Unable to prepare details. Please retry."));
        }
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [focused, Screen, load, attempt]);
  if (Screen) return <Screen />;
  return (
    <TransactionDetailsLoading
      title={title}
      loading={!error}
      error={error}
      retry={() => setAttempt((value) => value + 1)}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace(fallback)
      }
    />
  );
}
