import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Everything static stays in `app.json`; this adds the one thing a fork has to
 * change: the identity the stores know the app by. An Apple bundle id and an
 * Android package are registered to one developer account, so a build for
 * anyone else's account sets `ROUTLY_BUNDLE_ID` (and `ROUTLY_ANDROID_PACKAGE`
 * when the Android package differs). Unset, they are Routly's own.
 */
const DEFAULT_ID = 'com.assettrack.routly';

export default ({ config }: ConfigContext): ExpoConfig => {
  const bundleId = process.env.ROUTLY_BUNDLE_ID ?? DEFAULT_ID;
  return {
    ...config,
    name: config.name ?? 'Routly',
    slug: config.slug ?? 'routly',
    ios: { ...config.ios, bundleIdentifier: bundleId },
    android: { ...config.android, package: process.env.ROUTLY_ANDROID_PACKAGE ?? bundleId },
  };
};
