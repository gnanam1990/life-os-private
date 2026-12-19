// Which download fits the visitor's device. Only used to highlight one card;
// every button works the same for everyone, and nothing is stored or sent.
import type { PlatformId } from './downloads';

export function platformFor(userAgent: string, uaPlatform = ''): PlatformId | null {
  const ua = `${uaPlatform} ${userAgent}`.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return null; // no iPhone download yet
  if (/windows|win32|win64/.test(ua)) return 'windows';
  if (/macintosh|mac os x|macos/.test(ua)) return 'macos';
  return null;
}
