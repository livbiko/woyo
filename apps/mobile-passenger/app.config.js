const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const IS_LOCAL = process.env.APP_ENV === 'local';

// Reuses the pre-existing @livbiko/woyo EAS project (created 2026-07-24,
// com.woyo.app confirmed unique on Play Store, Apple listing already
// registered under ascAppId 6794617379) — originally set up for a single
// combined Woyo app, now the identity for the split-off Passenger app.
const EAS_PROJECT_ID = process.env.WOYO_EAS_PROJECT_ID || '7d1b5578-f81d-4e6a-a8bd-23d61b283bfd';

// Woyo brand — deep indigo ground, warm marigold-gold mark (matches
// 225woyo.com). Icon/splash/adaptive-icon assets: assets/woyo-*.png.
const WOYO_RED = '#E11D2E';

const appName = 'Woyo';
const packageName = 'com.woyo.app';
const scheme = 'woyo';

// Pins api.tekeche.com to ISRG Root X1 (stable across Let's Encrypt cert rotations)
// plus the current leaf cert. Leaf pin expires 2026-08-19 — update before then.
const withNetworkSecurity = (config) => {
  config = withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) app.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return c;
  });
  config = withDangerousMod(config, [
    'android',
    (c) => {
      const xmlDir = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      const networkSecurityXml = IS_LOCAL
        ? `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- Local dev build: allow cleartext and user-installed CAs so the device
       can reach a local dev API and any local HTTPS proxy -->
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system"/>
      <certificates src="user"/>
    </trust-anchors>
  </base-config>
</network-security-config>
`
        : `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">api.tekeche.com</domain>
    <pin-set expiration="2026-08-19">
      <!-- api.tekeche.com leaf cert (expires 2026-08-19) -->
      <pin digest="SHA-256">izr4vuvywebtfhrGXM+MV5kjtAwNEwzoaCA3h3/JyIE=</pin>
      <!-- ISRG Root X1 — permanent backup, valid for all Let's Encrypt certs -->
      <pin digest="SHA-256">9Fk6HgfMnM7/vtnBHcUhg1b3gU2bIpSd50XmKZkMbGA=</pin>
    </pin-set>
  </domain-config>
</network-security-config>
`;
      fs.writeFileSync(
        path.join(xmlDir, 'network_security_config.xml'),
        networkSecurityXml
      );
      return c;
    },
  ]);
  return config;
};

// Explicitly removes AD_ID permission injected by Google Play Services
const withRemoveAdIdPermission = (config) =>
  withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }
    if (!manifest['uses-permission']) manifest['uses-permission'] = [];
    const already = manifest['uses-permission'].some(
      (p) => p.$?.['android:name'] === 'com.google.android.gms.permission.AD_ID'
    );
    if (!already) {
      manifest['uses-permission'].push({
        $: { 'android:name': 'com.google.android.gms.permission.AD_ID', 'tools:node': 'remove' },
      });
    }
    return c;
  });

// Removes ACCESS_BACKGROUND_LOCATION and FOREGROUND_SERVICE_LOCATION injected
// unconditionally by expo-location's own manifest -- this app only ever uses
// foreground location (see NSLocationWhenInUseUsageDescription below); no
// background task code exists anywhere in this app, so these permissions are
// unused dead weight that otherwise trip Play Console's background-location
// policy declaration.
const withRemoveBackgroundLocationPermissions = (config) =>
    withAndroidManifest(config, (c) => {
          const manifest = c.modResults.manifest;
          if (!manifest.$['xmlns:tools']) {
                  manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
          }
          if (!manifest['uses-permission']) manifest['uses-permission'] = [];
          const toRemove = [
                  'android.permission.ACCESS_BACKGROUND_LOCATION',
                  'android.permission.FOREGROUND_SERVICE_LOCATION',
                ];
          toRemove.forEach((permName) => {
                  const already = manifest['uses-permission'].some(
                            (p) => p.$?.['android:name'] === permName
                                    );
                  if (!already) {
                            manifest['uses-permission'].push({ $: { 'android:name': permName, 'tools:node': 'remove' } });
                  }
          });
          return c;
    });


module.exports = withNetworkSecurity(withRemoveAdIdPermission(withRemoveBackgroundLocationPermissions({
  expo: {
    name: appName,
    slug: 'woyo',
    // Bumped with the Expo 58 upgrade: runtimeVersion follows this, so updates
    // built for the Expo 54 app never reach this one (and the reverse).
    version: '1.1.0',
    orientation: 'portrait',
    icon: './assets/woyo-icon.png',
    userInterfaceStyle: 'dark',
    scheme: scheme,
    updates: {
      enabled: true,
      fallbackToCacheTimeout: 0,
      checkAutomatically: 'ON_LOAD',
    },
    runtimeVersion: { policy: 'appVersion' },
    splash: {
      image: './assets/woyo-splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: WOYO_RED,
    },
    ios: {
      // The pages are white: black clock and light keyboard. Builds with the iOS 27 SDK
      // follow this setting and ignore the StatusBar component.
      userInterfaceStyle: 'light',
      supportsTablet: false,
      bundleIdentifier: packageName,
      buildNumber: '1',
      infoPlist: {
        NSLocationWhenInUseUsageDescription: `${appName} utilise votre position pour les courses.`,
        NSCameraUsageDescription: 'Utilisé pour la vérification KYC.',
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: packageName,
      // Firebase project "tekeche-woyo": Android needs it to receive notifications.
      googleServicesFile: './google-services.json',
      adaptiveIcon: {
        foregroundImage: './assets/woyo-adaptive-icon.png',
        backgroundColor: WOYO_RED,
      },
      permissions: [
        'ACCESS_FINE_LOCATION',
        'ACCESS_COARSE_LOCATION',
        'CAMERA',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_FINE_LOCATION',
      ],
    },
    plugins: [
      // R8 code shrinking/obfuscation for release builds (Play "DEX code optimisation" warning, fix by Feb 2027).
      ['expo-build-properties', { android: { enableMinifyInReleaseBuilds: true } }],
      [
        'react-native-maps',
        {
          iosGoogleMapsApiKey: 'AIzaSyBOPZ6_UZHwuyKtQOyugnMjt8hs-JlGapQ',
          androidGoogleMapsApiKey: 'AIzaSyBOPZ6_UZHwuyKtQOyugnMjt8hs-JlGapQ',
        },
      ],
      'expo-router',
      'expo-updates',
      'expo-location',
      [
        'expo-notifications',
        {
          icon: './assets/woyo-icon.png',
          color: WOYO_RED,
          androidMode: 'default',
          androidCollapsedTitle: appName,
        },
      ],
      'expo-font',
      [
        'expo-image-picker',
        {
          photosPermission: 'Utilisé pour uploader vos documents.',
          cameraPermission: 'Utilisé pour prendre des photos.',
        },
      ],
    ],
    extra: {
      router: {},
      eas: {
        projectId: EAS_PROJECT_ID,
      },
    },
    owner: 'livbiko',
  },
})));
