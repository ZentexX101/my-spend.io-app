const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

module.exports = (() => {
  // 1. Get the standard base config from Expo
  const config = getDefaultConfig(__dirname);
  const { transformer, resolver } = config;

  // Limit Metro workers to reduce memory pressure
  config.maxWorkers = 2;

  // 2. Enable CSS for NativeWind
  config.transformer.css = true;

  // 3. Configure the SVG Transformer
  config.transformer = {
    ...config.transformer,
    babelTransformerPath: require.resolve("react-native-svg-transformer/expo"),
  };

  // 4. Update resolver to treat .svg as source code instead of generic static assets
  config.resolver = {
    ...resolver,
    assetExts: resolver.assetExts.filter((ext) => ext !== "svg"),
    sourceExts: [...resolver.sourceExts, "svg"],
  };

  // 5. Wrap everything with NativeWind configuration wrapper
  return withNativeWind(config, { input: "./global.css" });
})();
