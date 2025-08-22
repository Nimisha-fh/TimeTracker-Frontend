module.exports = {
  root: true,
  extends: [
    '@react-native',
    'plugin:react-native/all'
  ],
  plugins: [
    'react-native'
  ],
  rules: {
    'react-native/no-raw-text': 'error',
    'react-native/no-unused-styles': 'warn',
    'react-native/split-platform-components': 'warn',
    'react-native/no-inline-styles': 'warn',
  },
};

