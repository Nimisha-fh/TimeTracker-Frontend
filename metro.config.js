const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 🔥 FORCE PORT 8082: Configure Metro to always use port 8082
config.server = {
  port: 8082,
};

module.exports = config;

