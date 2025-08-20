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
            "@screens": "./src/screens",
            "@services": "./src/services",
            "@constants": "./src/constants",
            "@colors": "./src/constants/colors",
            "@context": "./src/context",
            "@navigation": "./src/navigation",
            "@utils": "./src/utils",
            "@providers": "./src/providers",
            "@store": "./src/store",
          },
        },
      ],
    ],
  };
};
