// Budget actions share the common button's guards/feedback, with an explicit native target.
import CommonButton from "@/components/CommonButton";
import type { ComponentProps } from "react";

export default function BudgetButton(
  props: ComponentProps<typeof CommonButton>,
) {
  return (
    <CommonButton
      {...props}
      size="compact"
      minHeight={44}
      textStyle={{
        fontSize: 14,
        lineHeight: 20,
        textAlign: "center",
        flexShrink: 1,
      }}
    />
  );
}
