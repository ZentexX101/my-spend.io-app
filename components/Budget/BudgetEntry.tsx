// Paint the native shell before evaluating the dashboard/setup module; no minimum dwell.
import FeaturePage from "@/components/ui/FeaturePage";
import BudgetSkeleton from "./BudgetSkeleton";
import BudgetButton from "./BudgetButton";
import { useAlertDialog } from "@/hooks/useAlertDialog";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useState, type ComponentType } from "react";

export default function BudgetEntry({
  load,
  setup = false,
}: {
  load: () => ComponentType;
  setup?: boolean;
}) {
  const focused = useIsFocused();
  const { showError } = useAlertDialog();
  const [Screen, setScreen] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!focused || Screen || failed) return;
    let active = true;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!active) return;
        try {
          const Content = load();
          setScreen(() => Content);
        } catch {
          setFailed(true);
          showError(
            "Budget could not be prepared. Please retry.",
            "Unable to open Budget",
          );
        }
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [focused, Screen, failed, load, attempt, showError]);
  if (Screen) return <Screen />;
  return (
    <FeaturePage
      title={setup ? "Budget setup" : "Budget"}
      layoutMode="adaptive"
      keyboardAware={false}
    >
      {failed ? (
        <BudgetButton
          buttonText="Retry Budget"
          onPressFunc={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        />
      ) : (
        <BudgetSkeleton setup={setup} />
      )}
    </FeaturePage>
  );
}
