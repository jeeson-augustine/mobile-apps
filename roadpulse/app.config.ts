import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Adds secrets that must not live in git. Set them as EAS environment variables
 * (see docs/STORE_SUBMISSION.md) or in a local .env file.
 *
 * - GOOGLE_MAPS_ANDROID_API_KEY: Maps SDK for Android key used by the in-app map on Android.
 *   iOS uses Apple Maps and needs no key.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const plugins = [...(config.plugins ?? [])];
  plugins.push([
    'react-native-maps',
    process.env.GOOGLE_MAPS_ANDROID_API_KEY
      ? { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY }
      : {},
  ]);
  return {
    ...config,
    name: config.name ?? 'RoadPulse',
    slug: config.slug ?? 'roadpulse',
    plugins,
  };
};
