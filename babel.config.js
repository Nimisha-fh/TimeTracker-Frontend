module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          root: ["./src"],
          extensions: [".js", ".ios.js", ".android.js"],
          alias: {
            "@": "./src",
            "@assets": "./src/assets",
            "@components": "./src/components",
            "@navigators": "./src/navigators",
            "@screens": "./src/screens",
            "@helpers": "./src/helpers",
            "@services": "./src/services",
            "@redux": "./src/redux",
            "@constants": "./src/constants",
            "@colors": "./src/constants/colors",
            "@scaleUtils": "./src/utils/scaleUtils",
            "@context": "./src/context",
            "@navigation": "./src/navigation",
            "@utils": "./src/utils",
            "@config": "./config",
          },
        },
      ],
    ],
  };
};
