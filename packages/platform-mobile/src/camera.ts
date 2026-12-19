import { base64Decode } from './binary.js';
import type { FilesystemLike } from './file-store.js';

export interface CameraLike {
  takePhoto(options: {
    quality?: number;
    correctOrientation?: boolean;
    encodingType?: number;
    saveToGallery?: boolean;
    editable?: 'in-app' | 'external' | 'no';
    includeMetadata?: boolean;
  }): Promise<{ type: number; uri?: string; saved: boolean; metadata?: { format?: string } }>;
}

export interface CapturedImage {
  bytes: Uint8Array;
  mime: 'image/jpeg' | 'image/png';
}

export async function captureInvoiceImage(camera: CameraLike, filesystem: FilesystemLike): Promise<CapturedImage> {
  const photo = await camera.takePhoto({
    quality: 90,
    correctOrientation: true,
    encodingType: 0,
    saveToGallery: false,
    editable: 'no',
    includeMetadata: true,
  });
  if (typeof photo.uri !== 'string' || photo.uri.length === 0) throw new Error('camera returned no image file');
  const read = await filesystem.readFile({ path: photo.uri });
  if (typeof read.data !== 'string') throw new Error('camera image is unreadable');
  const format = photo.metadata?.format?.toLowerCase();
  return { bytes: base64Decode(read.data), mime: format === 'png' ? 'image/png' : 'image/jpeg' };
}
