/**
 * Expo config plugin: real Android app blocking + DND for Aimzo.
 *
 * Adds the Kotlin blocker module (plugins/blocker/*.kt) to the generated
 * Android project, declares its foreground service / receivers /
 * permissions in the manifest, and registers the React package in
 * MainApplication. Runs during `expo prebuild` (EAS managed workflow).
 */
const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
  AndroidConfig,
} = require('@expo/config-plugins');

const KOTLIN_FILES = [
  'AimzoBlockerModule.kt',
  'AimzoBlockerPackage.kt',
  'BlockerService.kt',
  'BlockScheduler.kt',
];

function withBlockerManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

    // Permissions for real blocking + DND.
    const permissions = [
      'android.permission.PACKAGE_USAGE_STATS',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.ACCESS_NOTIFICATION_POLICY',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.RECEIVE_BOOT_COMPLETED',
    ];
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const name of permissions) {
      if (!manifest['uses-permission'].some((p) => p.$['android:name'] === name)) {
        const entry = { $: { 'android:name': name } };
        if (name === 'android.permission.PACKAGE_USAGE_STATS') {
          entry.$['tools:ignore'] = 'ProtectedPermissions';
        }
        manifest['uses-permission'].push(entry);
      }
    }

    // Package visibility: let us list launcher apps for the picker.
    manifest.queries = manifest.queries || [];
    const hasLauncherQuery = manifest.queries.some((q) =>
      JSON.stringify(q).includes('android.intent.category.LAUNCHER'));
    if (!hasLauncherQuery) {
      manifest.queries.push({
        intent: [{
          action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
          category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
        }],
      });
    }

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.service = app.service || [];
    if (!app.service.some((s) => s.$['android:name'] === '.blocker.BlockerService')) {
      app.service.push({
        $: {
          'android:name': '.blocker.BlockerService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'specialUse',
        },
        property: [{
          $: {
            'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
            'android:value':
              'Blocks distracting apps with an overlay during user-started focus lock sessions',
          },
        }],
      });
    }
    app.receiver = app.receiver || [];
    const receivers = [
      {
        $: { 'android:name': '.blocker.BlockAlarmReceiver', 'android:exported': 'false' },
      },
      {
        $: { 'android:name': '.blocker.BootReceiver', 'android:exported': 'true' },
        'intent-filter': [{
          action: [{ $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } }],
        }],
      },
    ];
    for (const r of receivers) {
      if (!app.receiver.some((x) => x.$['android:name'] === r.$['android:name'])) {
        app.receiver.push(r);
      }
    }
    return cfg;
  });
}

function withBlockerMainApplication(config) {
  return withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('AimzoBlockerPackage')) {
      // Kotlin MainApplication (Expo SDK 52 template).
      src = src.replace(
        /(package\s+[\w.]+)/,
        '$1\n\nimport com.aimzo.app.blocker.AimzoBlockerPackage'
      );
      if (src.includes('PackageList(this).packages.apply')) {
        src = src.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n          add(AimzoBlockerPackage())'
        );
      } else if (src.includes('val packages = PackageList(this).packages')) {
        src = src.replace(
          'val packages = PackageList(this).packages',
          'val packages = PackageList(this).packages\n      packages.add(AimzoBlockerPackage())'
        );
      } else {
        throw new Error(
          'withAimzoBlocker: could not find package list in MainApplication'
        );
      }
      cfg.modResults.contents = src;
    }
    return cfg;
  });
}

function withBlockerSources(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const destDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app/src/main/java/com/aimzo/app/blocker'
      );
      fs.mkdirSync(destDir, { recursive: true });
      for (const file of KOTLIN_FILES) {
        fs.copyFileSync(path.join(__dirname, 'blocker', file), path.join(destDir, file));
      }
      return cfg;
    },
  ]);
}

module.exports = (config) =>
  withBlockerSources(withBlockerMainApplication(withBlockerManifest(config)));
