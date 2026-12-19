import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const dirs: string[] = [];
function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lifeos-m20-pack-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop() ?? '', { recursive: true, force: true });
});

describe('Capacitor shell configuration', () => {
  it('uses the static web bundle, encrypted SQLite, native HTTP and a fifteen-minute background request', async () => {
    const config = (await import('../../capacitor.config.js')).default;
    expect(config.appId).toBe('ai.lifeos.app');
    expect(config.appName).toBe('Life OS');
    expect(config.webDir).toBe('www');
    expect(config.plugins?.CapacitorSQLite).toMatchObject({
      iosIsEncryption: true,
      iosExcludeFromBackup: true,
      androidIsEncryption: true,
      iosBiometric: { biometricAuth: false },
      androidBiometric: { biometricAuth: false },
    });
    expect(config.plugins?.BackgroundRunner).toMatchObject({
      label: 'ai.lifeos.app.background',
      src: 'runners/background.js',
      event: 'lifeosBackgroundTick',
      repeat: true,
      interval: 15,
      autoStart: true,
    });
  });

  it('the background runner records only a non-secret tick marker for S14 measurement', async () => {
    const source = readFileSync(new URL('../../runners/background.js', import.meta.url), 'utf8');
    expect(source).toContain('lifeosBackgroundTick');
    expect(source).toContain('lifeos.background.lastTick');
    expect(source).not.toMatch(/MONID|OPENAI|API_KEY|vault\.key/i);
  });
});

describe('native privacy and operating-system configuration', () => {
  it('keeps the Android vault out of OS backup and strips unused plugin location and exact-alarm permissions', () => {
    const manifest = readFileSync(new URL('../../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android.permission.ACCESS_FINE_LOCATION" tools:node="remove"');
    expect(manifest).toContain('android.permission.ACCESS_BACKGROUND_LOCATION" tools:node="remove"');
    expect(manifest).toContain('android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove"');
    expect(manifest).toContain('android.permission.INTERNET');
  });

  it('declares the iOS camera purpose and only the exact Life OS background task identifier', () => {
    const plist = readFileSync(new URL('../../ios/App/App/Info.plist', import.meta.url), 'utf8');
    expect(plist).toContain('NSCameraUsageDescription');
    expect(plist).toContain('Life OS uses the camera only when you capture a document for on-device reading.');
    expect(plist).toContain('<string>processing</string>');
    expect(plist).toContain('<string>ai.lifeos.app.background</string>');
  });

  it('signs iOS with the keychain entitlement and links SQLCipher before ML Kit system SQLite', () => {
    const entitlements = readFileSync(new URL('../../ios/App/App/App.entitlements', import.meta.url), 'utf8');
    expect(entitlements).toContain('keychain-access-groups');
    expect(entitlements).toContain('$(AppIdentifierPrefix)ai.lifeos.app');
    const project = readFileSync(new URL('../../ios/App/App.xcodeproj/project.pbxproj', import.meta.url), 'utf8');
    expect(project.match(/CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g)).toHaveLength(2);
    expect(project.match(/OTHER_LDFLAGS = "-framework SQLCipher";/g)).toHaveLength(2);
  });
});

describe('mobile web bundle preparation', () => {
  it('copies the real web bundle unchanged and prepends only the in-process bridge bundle', async () => {
    // @ts-expect-error the packaging helper is plain JavaScript run by Node
    const { prepareMobileWeb } = await import('../../scripts/prepare-web.mjs');
    const webDist = tmpDir();
    const out = tmpDir();
    mkdirSync(join(webDist, 'assets'), { recursive: true });
    writeFileSync(join(webDist, 'index.html'), '<html><head></head><body><script type="module" src="/assets/index.js"></script></body></html>');
    writeFileSync(join(webDist, 'assets', 'index.js'), 'window.__LIFEOS_WEB_BUNDLE__=true;');
    const bootFile = join(tmpDir(), 'mobile-boot.js');
    writeFileSync(bootFile, 'window.__LIFEOS_BOOT__=true;');
    await prepareMobileWeb({ webDist, outDir: out, bootFile });
    expect(readFileSync(join(out, 'assets', 'index.js'), 'utf8')).toBe('window.__LIFEOS_WEB_BUNDLE__=true;');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('mobile-boot.js');
    expect(existsSync(join(out, 'runners', 'background.js'))).toBe(true);
  });
});
