import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Camera } from '@capacitor/camera';
import { App } from '@capacitor/app';
import { TextRecognition, Script } from '@capacitor-mlkit/text-recognition';
import type { Ports } from '@lifeos/contracts';
import { MobileDbFactory } from './sqlite-db.js';
import { MobileKeyProvider, MobileSecretStore } from './secure-storage.js';
import { MobileHttpClient } from './http-client.js';
import { MobileNotifier } from './notifier.js';
import { MobileFileStore } from './file-store.js';
import { MobileOcrClient } from './ocr-client.js';
import { MobileBackgroundTrigger, type MobilePlatform } from './background-trigger.js';

export function mobilePlatform(): MobilePlatform {
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
}

export function createNativeMobilePorts(): Ports {
  const isNative = () => Capacitor.isNativePlatform();
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  return {
    clock: { now: () => new Date(), timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone },
    dbFactory: new MobileDbFactory(sqlite, { platform: mobilePlatform() }),
    keyProvider: new MobileKeyProvider(SecureStoragePlugin, isNative),
    secretStore: new MobileSecretStore(SecureStoragePlugin, isNative),
    httpClient: new MobileHttpClient(CapacitorHttp),
    notifier: new MobileNotifier(LocalNotifications),
    backgroundTrigger: new MobileBackgroundTrigger(App, mobilePlatform()),
    fileStore: new MobileFileStore(Filesystem, Directory.Data),
    ocrClient: new MobileOcrClient(TextRecognition, Filesystem, Directory.Cache),
  };
}

export { Camera, Filesystem, Script };
