// Selects the original SVG and passes its colour directly through currentColor.
import Chevron from "@/assets/icons/settings/chevron-right.svg";
import Display from "@/assets/icons/settings/display.svg";
import Logout from "@/assets/icons/settings/logout.svg";
import Privacy from "@/assets/icons/settings/privacy.svg";
import Profile from "@/assets/icons/settings/profile.svg";
import Security from "@/assets/icons/settings/security.svg";
import Plan from "@/assets/icons/settings/subscription-plan.svg";
import Terms from "@/assets/icons/settings/terms.svg";
import AccountCrown from "@/assets/icons/transactions/alert-pro-crown.svg";
import { cssInterop } from "nativewind";
import type { StyleProp, ViewStyle } from "react-native";

const GLYPHS = {
  profile: Profile,
  display: Display,
  security: Security,
  plan: Plan,
  terms: Terms,
  privacy: Privacy,
  logout: Logout,
  chevron: Chevron,
  accountCrown: AccountCrown,
};

export type SettingsGlyphName = keyof typeof GLYPHS;

function SettingsGlyph({
  name,
  color,
}: {
  name: SettingsGlyphName;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const Component = GLYPHS[name];
  return <Component accessible={false} color={color ?? "currentColor"} />;
}

export default cssInterop(SettingsGlyph, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});
