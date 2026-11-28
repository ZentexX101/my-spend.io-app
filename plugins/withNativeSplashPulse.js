// SDK55: keep normal Expo PNG fallbacks; replace only Android31+ with a native pulse.
// Register BEFORE expo-splash-screen: its styles mod runs first, then this override.
const { AndroidConfig, XML, withAndroidStyles, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");

const LOGO_SVG = "assets/icons/home/myspend-logo.svg";
const LOGO_WIDTH = 180;
const HALF_CYCLE_MS = 700;

async function animatedLogo(projectRoot) {
  const { svg } = await XML.parseXMLAsync(await fs.readFile(path.join(projectRoot, LOGO_SVG), "utf8"));
  // This asset is already path-only. Fail rather than silently lose future SVG effects.
  const group = svg?.g?.[0];
  if (svg?.$?.viewBox !== "0 0 110.054 26" || svg.g.length !== 1 ||
      Object.keys(svg).some((key) => !["$", "g"].includes(key)) ||
      Object.keys(group).some((key) => !["$", "path"].includes(key)) || group.$?.transform ||
      group.path?.length !== 13) {
    throw new Error("Review splash vector conversion after changing the Home logo SVG.");
  }
  const paths = group.path.map(({ $: attrs }) => {
    if (Object.keys(attrs).some((key) => !["id", "d", "fill"].includes(key)) ||
        !["#00A46B", "white"].includes(attrs.fill) || !/^[MmZzLlHhVvCcSsQqTtAa\d\s.,+eE-]+$/.test(attrs.d)) {
      throw new Error("Unsupported splash SVG path; preserve its geometry before converting.");
    }
    return `        <path android:fillColor="@color/myspend_splash_${attrs.fill === "white" ? "accent" : "primary"}" android:pathData="${attrs.d}" />`;
  }).join("\n");

  // Android's animated-icon canvas432/safe-circle288 is 1.5x the static288/192.
  // A180x42.5dp wordmark fits wholly inside the static192dp circle (diagonal<192).
  const width = LOGO_WIDTH * 1.5;
  const scale = width / 110.054;
  const x = (432 - width) / 2;
  const y = (432 - 26 * scale) / 2;
  return `<?xml version="1.0" encoding="utf-8"?>
<animated-vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt">
  <aapt:attr name="android:drawable">
    <vector android:name="logo" android:width="432dp" android:height="432dp" android:viewportWidth="432" android:viewportHeight="432" android:alpha="1">
      <group android:scaleX="${scale}" android:scaleY="${scale}" android:translateX="${x}" android:translateY="${y}">
${paths}
      </group>
    </vector>
  </aapt:attr>
  <target android:name="logo">
    <aapt:attr name="android:animation">
      <objectAnimator android:propertyName="alpha" android:valueFrom="1" android:valueTo="0.4" android:valueType="floatType" android:duration="${HALF_CYCLE_MS}" android:repeatCount="infinite" android:repeatMode="reverse" android:interpolator="@android:interpolator/accelerate_decelerate" />
    </aapt:attr>
  </target>
</animated-vector>
`;
}

module.exports = function withNativeSplashPulse(config) {
  config = withAndroidStyles(config, (mod) => {
    const theme = mod.modResults.resources.style?.find((style) => style.$.name === "Theme.App.SplashScreen");
    if (theme?.$.parent !== "Theme.SplashScreen") {
      throw new Error("Native splash pulse must run with the SDK55 expo-splash-screen plugin.");
    }
    mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
      add: true,
      parent: { name: "Theme.App.SplashScreen" },
      name: "windowSplashScreenAnimatedIcon",
      value: "@drawable/myspend_splash_icon",
    });
    // Duration metadata for Android12; this never delays hideAsync or route readiness.
    mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
      add: true,
      parent: { name: "Theme.App.SplashScreen" },
      name: "windowSplashScreenAnimationDuration",
      value: String(HALF_CYCLE_MS * 2),
    });
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const drawable = await animatedLogo(mod.modRequest.projectRoot);
    const res = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res");
    const resources = {
      "drawable-v31/myspend_splash_icon.xml": drawable,
      "values/myspend_splash.xml": `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <item type="drawable" name="myspend_splash_icon">@drawable/splashscreen_logo</item>
  <color name="myspend_splash_primary">#0A3A3C</color>
  <color name="myspend_splash_accent">#00B777</color>
</resources>
`,
      "values-night/myspend_splash.xml": `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="myspend_splash_primary">#00A46B</color>
  <color name="myspend_splash_accent">#FFFFFF</color>
</resources>
`,
    };
    for (const [relative, contents] of Object.entries(resources)) {
      const file = path.join(res, relative);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, contents);
    }
    return mod;
  }]);
};
