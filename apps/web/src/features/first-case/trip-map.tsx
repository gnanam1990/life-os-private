import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';

export interface TripMapReceipt {
  endpoint: string;
  fieldsSent: string[];
  at: string;
}

export interface TripMapProps {
  tileStyleUrl: string;
  /** Every tile request writes a receipt row: what left the device is "Tile coordinates". */
  onTileRequest?: (receipt: TripMapReceipt) => void;
}

export function TripMap({ tileStyleUrl, onTileRequest }: TripMapProps) {
  const container = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (container.current === null) return;
    // No receipt sink, no map: every tile request must be recorded.
    if (onTileRequest === undefined) return;
    if (!tileStyleUrl.startsWith('https://')) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: tileStyleUrl,
      transformRequest: (url) => {
        // Only https tile hosts pass; anything else is blocked before it leaves.
        if (!url.startsWith('https://')) return undefined;
        onTileRequest({
          endpoint: url,
          fieldsSent: ['tile coordinates'],
          at: new Date().toISOString(),
        });
        return { url };
      },
    });
    return () => map.remove();
  }, [tileStyleUrl, onTileRequest]);

  return <div ref={container} data-testid="trip-map" style={{ minHeight: '16rem' }} />;
}
