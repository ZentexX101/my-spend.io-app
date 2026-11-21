// Reapply the pinned office updater's SDK55 build migration and safe native launch result on install.
const fs = require("node:fs");
const path = require("node:path");
const packageFile = require.resolve("expo-in-app-updates/package.json");
if (JSON.parse(fs.readFileSync(packageFile, "utf8")).version !== "0.9.0") {
  throw new Error("Review the updater compatibility patch before changing its pinned version.");
}
const gradleFile = path.join(path.dirname(packageFile), "android/build.gradle");
const original = fs.readFileSync(gradleFile, "utf8").replace(/\r\n/g, "\n");
const legacy = `apply plugin: 'com.android.library'

group = 'expo.modules.inappupdates'
version = '0.1.0'

def expoModulesCorePlugin = new File(project(":expo-modules-core").projectDir.absolutePath, "ExpoModulesCorePlugin.gradle")
apply from: expoModulesCorePlugin
applyKotlinExpoModulesCorePlugin()
useCoreDependencies()
useExpoPublishing()
useDefaultAndroidSdkVersions()`;
const modern = `plugins {
  id 'com.android.library'
  id 'expo-module-gradle-plugin'
}

group = 'expo.modules.inappupdates'
version = '0.1.0'`;
if (!original.startsWith(modern)) {
  if (!original.startsWith(legacy)) {
    throw new Error("Unexpected updater Gradle source; review rather than silently patching it.");
  }
  fs.writeFileSync(gradleFile, original.replace(legacy, modern));
}

// 0.9.0 otherwise resolves true unconditionally and lets launch exceptions escape the native callback.
const nativeFile = path.join(path.dirname(packageFile), "android/src/main/java/expo/modules/inappupdates/ExpoInAppUpdatesModule.kt");
const native = fs.readFileSync(nativeFile, "utf8");
const launch = /appUpdateManager\.startUpdateFlowForResult\(appUpdateInfo, activity, appUpdateOptions, requestCode\)\s+promise\.resolve\(true\)/;
const safeLaunch = [
  "// CP12: report launch failure without crashing or claiming installation succeeded.",
  "                        try {",
  "                            val started = appUpdateManager.startUpdateFlowForResult(appUpdateInfo, activity, appUpdateOptions, requestCode)",
  "                            promise.resolve(started)",
  "                        } catch (error: Exception) {",
  '                            promise.reject(CodedException("Failed to start update flow: ${error.message}", error))',
  "                        }",
].join("\n");
if (!native.includes("// CP12: report launch failure")) {
  if (!launch.test(native)) throw new Error("Unexpected updater launch source; review the native patch.");
  fs.writeFileSync(nativeFile, native.replace(launch, safeLaunch));
}
