module.exports = function (api) {
  api.cache(true);
  return {
    presets: [["babel-preset-expo", { unstable_transformImportMeta: true }]],
    plugins: [
      // Required for react-native-reanimated 4.x worklets transformation.
      // Must come BEFORE react-compiler plugin.
      "react-native-worklets/plugin",
    ],
  };
};
