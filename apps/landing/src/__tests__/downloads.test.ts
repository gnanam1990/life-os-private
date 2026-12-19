import { describe, expect, it } from 'vitest';
import { assetUrl, downloads, downloadVars, formatBytes, metaLine, renderMarkers, type DownloadConfig } from '../downloads';

const cfg: DownloadConfig = {
  version: '0.1.0',
  tag: 'v0.1.0',
  repository: 'https://github.com/gnanam1990/life-os',
  platforms: {
    windows: { asset: 'a b.exe', requires: 'Windows', signing: 's', bytes: 104_857_600, sha256: 'x' },
    macos: { asset: 'm.dmg', requires: 'macOS', signing: 's', bytes: null, sha256: null },
    android: { asset: 'p.apk', requires: 'Android', signing: 's', bytes: 5_452_595, sha256: 'y' },
  },
};

describe('download links', () => {
  it('points every button at an asset on the tagged release', () => {
    expect(assetUrl(cfg, 'windows')).toBe('https://github.com/gnanam1990/life-os/releases/download/v0.1.0/a%20b.exe');
  });

  it('shows the version, and the size in MB once it is known', () => {
    expect(metaLine(cfg, 'windows')).toBe('v0.1.0 · 100.0 MB');
    expect(metaLine(cfg, 'android')).toBe('v0.1.0 · 5.2 MB');
    expect(metaLine(cfg, 'macos')).toBe('v0.1.0');
  });

  it('refuses a size that is not a real file size', () => {
    expect(() => formatBytes(0)).toThrow();
    expect(() => formatBytes(Number.NaN)).toThrow();
  });

  it('fills markers and fails on an unknown one', () => {
    const vars = downloadVars(cfg);
    expect(renderMarkers('<a href="{{dl.android.href}}">{{ dl.version }}</a>', vars)).toBe(
      '<a href="https://github.com/gnanam1990/life-os/releases/download/v0.1.0/p.apk">0.1.0</a>',
    );
    expect(() => renderMarkers('{{dl.linux.href}}', vars)).toThrow(/unknown marker/);
  });

  it('keeps the shipped config consistent', () => {
    expect(downloads.tag).toBe(`v${downloads.version}`);
    for (const p of Object.values(downloads.platforms)) {
      expect(p.asset).toContain(downloads.version);
      expect(p.asset).toMatch(/^[a-z0-9.-]+$/);
      expect(p.bytes === null || p.bytes > 0).toBe(true);
      expect(p.sha256 === null || /^[0-9a-f]{64}$/.test(p.sha256)).toBe(true);
    }
  });
});
