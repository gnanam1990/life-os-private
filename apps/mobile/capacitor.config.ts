/// <reference types="@capacitor/background-runner" />

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.lifeos.app',
  appName: 'Life OS',
  webDir: 'www',
  loggingBehavior: 'none',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosExcludeFromBackup: true,
      iosIsEncryption: true,
      iosKeychainPrefix: 'lifeos',
      iosBiometric: {
        biometricAuth: false,
        biometricTitle: 'Unlock Life OS',
      },
      androidIsEncryption: true,
      androidBiometric: {
        biometricAuth: false,
        biometricTitle: 'Unlock Life OS',
        biometricSubTitle: 'Use your device sign-in',
      },
    },
    BackgroundRunner: {
      label: 'ai.lifeos.app.background',
      src: 'runners/background.js',
      event: 'lifeosBackgroundTick',
      repeat: true,
      interval: 15,
      autoStart: true,
    },
  },
};

export default config;
