// Metro 設定。
// react-native-gifted-charts はグラデーション描画に `react-native-linear-gradient` を
// require するが、本プロジェクトは Expo 管理の `expo-linear-gradient` を使う。
// その名前解決を expo-linear-gradient に向けることで、ネイティブ(Expo Go)でも
// 「Unable to resolve module react-native-linear-gradient」で bundle が落ちないようにする。
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  'react-native-linear-gradient': require.resolve('expo-linear-gradient'),
};

module.exports = config;
