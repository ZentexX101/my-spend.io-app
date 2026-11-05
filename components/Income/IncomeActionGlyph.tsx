// Keeps exact downloaded SVG geometry while allowing token-coloured press feedback.
import DeleteGlyph from "@/assets/icons/income/income-action-delete.svg";
import DetailsGlyph from "@/assets/icons/income/income-action-details.svg";
import EditGlyph from "@/assets/icons/income/income-action-edit.svg";
import FieldGlyph from "@/assets/icons/income/income-edit-field.svg";
import { cssInterop } from "nativewind";
import { useId } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Defs, Mask, Rect } from "react-native-svg";

const GLYPHS = {
  edit: { Component: EditGlyph, width: 16, height: 16 },
  details: { Component: DetailsGlyph, width: 14.3333, height: 10.3333 },
  delete: { Component: DeleteGlyph, width: 20, height: 20 },
  field: { Component: FieldGlyph, width: 16, height: 16 },
};

function IncomeActionGlyph({
  name,
  color,
}: {
  name: keyof typeof GLYPHS;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const id = `income-glyph-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { Component, width, height } = GLYPHS[name];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        {/* Use the unchanged asset's alpha, not its hardcoded stroke colour. */}
        <Mask
          id={id}
          x={0}
          y={0}
          width={width}
          height={height}
          maskUnits="userSpaceOnUse"
          maskType="alpha"
        >
          <Component />
        </Mask>
      </Defs>
      <Rect
        width={width}
        height={height}
        fill={color ?? "currentColor"}
        mask={`url(#${id})`}
      />
    </Svg>
  );
}

export default cssInterop(IncomeActionGlyph, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});
