// Compile config mods into a temp fixture, not the app's native project or a binary.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { XML } = require("expo/config-plugins");
const withPulse = require("../plugins/withNativeSplashPulse");
const withExpoSplash = require("expo-splash-screen/plugin/build/withSplashScreen").default;
const app = require("../app.json").expo;
const options = app.plugins.find((p) => Array.isArray(p) && p[0] === "expo-splash-screen")[1];

test("installed Expo styles compose with native pulse and preserve the existing splash theme", async () => {
  const pulseIndex = app.plugins.indexOf("./plugins/withNativeSplashPulse");
  assert.ok(pulseIndex >= 0 && pulseIndex < app.plugins.findIndex((p) => Array.isArray(p) && p[0] === "expo-splash-screen"));
  const config = withExpoSplash(withPulse({
    name: "Fixture", slug: "fixture", _internal: { projectRoot: process.cwd() },
  }), options);
  const result = await config.mods.android.styles({
    ...config, modRequest: {}, modResults: { resources: { style: [{ $: { name: "AppTheme", parent: "ExistingTheme" }, item: [] }] } },
  });
  const styles = result.modResults.resources.style;
  const theme = styles.find((s) => s.$.name === "Theme.App.SplashScreen");
  assert.equal(theme.$.parent, "Theme.SplashScreen");
  const items = Object.fromEntries(theme.item.map((item) => [item.$.name, item._]));
  assert.equal(items.windowSplashScreenAnimatedIcon, "@drawable/myspend_splash_icon");
  assert.equal(items.windowSplashScreenAnimationDuration, "1400");
  assert.equal(items.windowSplashScreenBackground, "@color/splashscreen_background");
  assert.equal(items.postSplashScreenTheme, "@style/AppTheme");
  assert.equal(styles.find((s) => s.$.name === "AppTheme").$.parent, "ExistingTheme");
  const again = await config.mods.android.styles({ ...config, modRequest: {}, modResults: result.modResults });
  assert.deepEqual(again.modResults, result.modResults);
});

test("native resources preserve SVG geometry/themes, static fallbacks and mask safety; repeated generation is stable", async (t) => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), "myspend-splash-test-"));
  t.after(async () => {
    // Delete only this test's verified, directly nested temporary fixture.
    assert.equal(path.dirname(path.resolve(fixture)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(fixture).startsWith("myspend-splash-test-"));
    await fs.rm(fixture, { recursive: true, force: true });
  });
  const assets = ["assets/icons/home/myspend-logo.svg", "assets/images/branding/splash-logo.png", "assets/images/branding/splash-logo-dark.png"];
  const originals = await Promise.all(assets.map((p) => fs.readFile(p)));
  const config = withPulse({ name: "Fixture", slug: "fixture" });
  assert.equal(config.mods.ios, undefined);
  const platformProjectRoot = path.join(fixture, "android");
  const mod = { ...config, modRequest: { projectRoot: process.cwd(), platformProjectRoot } };
  await config.mods.android.dangerous(mod);
  const res = path.join(platformProjectRoot, "app/src/main/res");
  const names = ["drawable-v31/myspend_splash_icon.xml", "values/myspend_splash.xml", "values-night/myspend_splash.xml"];
  const files = await Promise.all(names.map((name) => fs.readFile(path.join(res, name), "utf8")));
  const [avd, light, dark] = await Promise.all(files.map((xml) => XML.parseXMLAsync(xml)));
  const vector = avd["animated-vector"]["aapt:attr"][0].vector[0];
  assert.equal(vector.$["android:name"], "logo");
  assert.equal(vector.$["android:alpha"], "1");
  const group = vector.group[0], attrs = group.$;
  const width = Number(attrs["android:scaleX"]) * 110.054;
  const height = Number(attrs["android:scaleY"]) * 26;
  const canvas = Number(vector.$["android:viewportWidth"]);
  const safeDiameter = canvas * 2 / 3;
  assert.ok(Math.hypot(width, height) < safeDiameter);
  assert.equal(width / canvas * 288, options.imageWidth);
  assert.equal(options.imageWidth, 180);
  assert.equal(options.backgroundColor, "#FFFFFF");
  assert.equal(options.dark.backgroundColor, "#1C1C1C");
  assert.equal(Number(attrs["android:translateX"]), (canvas - width) / 2);
  assert.equal(Number(attrs["android:translateY"]), (canvas - height) / 2);
  const svg = (await XML.parseXMLAsync(originals[0].toString())).svg;
  assert.deepEqual(group.path.map((p) => p.$["android:pathData"]), svg.g[0].path.map((p) => p.$.d));
  assert.deepEqual(group.path.map((p) => p.$["android:fillColor"]), svg.g[0].path.map((p) =>
    `@color/myspend_splash_${p.$.fill === "white" ? "accent" : "primary"}`));
  const target = avd["animated-vector"].target[0];
  assert.equal(target.$["android:name"], vector.$["android:name"]);
  const animator = target["aapt:attr"][0].objectAnimator[0].$;
  assert.equal(animator["android:propertyName"], "alpha");
  assert.equal(animator["android:valueFrom"], "1");
  assert.equal(animator["android:valueTo"], "0.4");
  assert.equal(animator["android:duration"], "700");
  assert.equal(animator["android:repeatMode"], "reverse");
  assert.equal(animator["android:repeatCount"], "infinite");
  assert.equal(light.resources.item[0]._, "@drawable/splashscreen_logo");
  assert.equal(light.resources.item[0].$.name, "myspend_splash_icon");
  const colors = (xml) => Object.fromEntries(xml.resources.color.map((c) => [c.$.name, c._]));
  assert.deepEqual(colors(light), { myspend_splash_primary: "#0A3A3C", myspend_splash_accent: "#00B777" });
  assert.deepEqual(colors(dark), { myspend_splash_primary: "#00A46B", myspend_splash_accent: "#FFFFFF" });
  await config.mods.android.dangerous(mod);
  assert.deepEqual(await Promise.all(names.map((name) => fs.readFile(path.join(res, name), "utf8"))), files);
  for (let i = 0; i < assets.length; i++) assert.deepEqual(await fs.readFile(assets[i]), originals[i]);
});
