const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 🔥 FORCE PORT 8081: Configure Metro to always use port 8081
config.server = {
  port: 8081,
};

// 🔥 BASIC RESOLVER CONFIGURATION: Only essential path aliases
config.resolver = {
  ...config.resolver,
  alias: {
    '@': './src',
    '@components': './src/components',
    '@screens': './src/screens',
    '@services': './src/services',
    '@constants': './src/constants',
    '@utils': './src/utils',
    '@providers': './src/providers',
    '@store': './src/store',
  },
};

module.exports = config;

