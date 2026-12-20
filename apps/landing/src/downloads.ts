// Download buttons come from one file, src/downloads.json. At build time the
// Vite config fills every {{dl.*}} marker in index.html from it, so the page
// ships plain links that work without JavaScript and cannot drift from the
// release assets.
import config from './downloads.json';

export type PlatformId = 'windows' | 'macos' | 'android';

export interface PlatformAsset {
  asset: string;
  requires: string;
  signing: string;
  bytes: number | null;
  sha256: string | null;
}

export interface DownloadConfig {
  version: string;
  tag: string;
  repository: string;
  platforms: Record<PlatformId, PlatformAsset>;
}

export const downloads = config as DownloadConfig;

const MB = 1024 * 1024;

/** File size as people read it on a download button: one decimal, in MB. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) throw new Error(`invalid size: ${bytes}`);
  return `${(bytes / MB).toFixed(1)} MB`;
}

export function assetUrl(cfg: DownloadConfig, id: PlatformId): string {
  return `${cfg.repository}/releases/download/${cfg.tag}/${encodeURIComponent(cfg.platforms[id].asset)}`;
}

/** The meta line under a button: version, then size when it is known. */
export function metaLine(cfg: DownloadConfig, id: PlatformId): string {
  const { bytes } = cfg.platforms[id];
  return bytes === null ? `v${cfg.version}` : `v${cfg.version} · ${formatBytes(bytes)}`;
}

/** Every value a {{dl.*}} marker can name. */
export function downloadVars(cfg: DownloadConfig): Record<string, string> {
  const vars: Record<string, string> = {
    'dl.version': cfg.version,
    'dl.tag': cfg.tag,
    'dl.releases': `${cfg.repository}/releases`,
  };
  for (const id of Object.keys(cfg.platforms) as PlatformId[]) {
    const p = cfg.platforms[id];
    vars[`dl.${id}.href`] = assetUrl(cfg, id);
    vars[`dl.${id}.asset`] = p.asset;
    vars[`dl.${id}.requires`] = p.requires;
    vars[`dl.${id}.signing`] = p.signing;
    vars[`dl.${id}.meta`] = metaLine(cfg, id);
  }
  return vars;
}

/** Replace every {{name}} marker; an unknown marker is a build error, never a blank. */
export function renderMarkers(html: string, vars: Record<string, string>): string {
  return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, name: string) => {
    const value = vars[name];
    if (value === undefined) throw new Error(`index.html names an unknown marker: {{${name}}}`);
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  });
}

const AVAILABILITY = /<!--dl-if:([\w-]+)-->([\s\S]*?)<!--dl-else-->([\s\S]*?)<!--\/dl-if-->/g;

/**
 * Keep the download markup of a platform only once its file is built (it has a
 * size in downloads.json); otherwise keep the fallback. A button never links a
 * file the release does not hold.
 */
export function renderAvailability(html: string, cfg: DownloadConfig): string {
  const out = html.replace(AVAILABILITY, (_, id: string, built: string, missing: string) => {
    const platform = cfg.platforms[id as PlatformId];
    if (platform === undefined) throw new Error(`index.html names an unknown platform: dl-if:${id}`);
    return platform.bytes === null ? missing : built;
  });
  if (out.includes('<!--dl-if:')) throw new Error('index.html has a dl-if block that is not closed');
  return out;
}
