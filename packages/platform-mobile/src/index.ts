export const packageName = '@lifeos/platform-mobile' as const;

export { MobileDbFactory, type MobileDbOptions, type MobileSqlitePlatform, type MobileSqliteConnection, type MobileSqliteConnector } from './sqlite-db.js';
export { MobileKeyProvider, MobileSecretStore, type NativePlatformProbe, type SecureStorageLike } from './secure-storage.js';
export { MobileHttpClient, type NativeHttpLike } from './http-client.js';
export { MobileNotifier, type LocalNotificationsLike } from './notifier.js';
export { MobileFileStore, type FilesystemLike } from './file-store.js';
export { MobileOcrClient, extractInvoiceFields, type TextBlockLike, type TextLineLike, type TextRecognitionLike } from './ocr-client.js';
export { captureInvoiceImage, type CameraLike, type CapturedImage } from './camera.js';
export { MobileBackgroundTrigger, type AppLifecycleLike, type ListenerHandleLike, type MobilePlatform } from './background-trigger.js';
export { base64Decode, base64Encode, hexDecode, hexEncode, notificationId, sha256Hex } from './binary.js';
