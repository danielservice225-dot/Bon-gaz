import { useEffect, useMemo, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

export interface MapMarker { lat: number; lng: number; color?: string; label?: string; }

const OSM_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© Contributeurs OpenStreetMap',
    },
  },
  layers: [{ id: 'osm', type: 'raster' as const, source: 'osm' }],
};

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  route?: { lat: number; lng: number }[];
  height?: number;
  className?: string;
  fitOnLoad?: boolean;
}

export default function MapView({ center, zoom = 11, markers = [], route, height = 320, className = '', fitOnLoad = true }: MapViewProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pinsRef = useRef<maplibregl.Marker[]>([]);
  const markersJson = useMemo(() => JSON.stringify(markers), [markers]);
  const routeJson = useMemo(() => JSON.stringify(route ?? []), [route]);
  const centerKey = center ? `${center[0]},${center[1]}` : '';

  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: boxRef.current,
      style: OSM_STYLE as unknown as maplibregl.StyleSpecification,
      center: center ?? [-4.024, 5.348],
      zoom,
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // recentrage
  useEffect(() => {
    if (centerKey && mapRef.current) {
      const [a, b] = centerKey.split(',').map(Number);
      mapRef.current.easeTo({ center: [b, a], zoom, duration: 600 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerKey]);

  // marqueurs
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    pinsRef.current.forEach((m) => m.remove());
    pinsRef.current = [];
    const ms: MapMarker[] = JSON.parse(markersJson);
    ms.forEach((m) => {
      if (m.lat == null || m.lng == null || Number.isNaN(m.lat) || Number.isNaN(m.lng)) return;
      const el = document.createElement('div');
      el.className = 'map-pin';
      el.style.background = m.color || '#0B5D3B';
      if (m.label) el.title = m.label;
      const pin = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([m.lng, m.lat]).addTo(map);
      if (m.label) {
        pin.setPopup(
          new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(
            `<div style="font-family:Instrument Sans,sans-serif;font-size:12px;font-weight:600;color:#0D1F14">${m.label}</div>`
          )
        );
      }
      pinsRef.current.push(pin);
    });
    if (fitOnLoad && ms.length > 1) {
      const b = new maplibregl.LngLatBounds();
      ms.forEach((m) => b.extend([m.lng, m.lat]));
      map.fitBounds(b, { padding: 46, maxZoom: 15, duration: 500 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markersJson]);

  // tracé GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const pts: { lat: number; lng: number }[] = JSON.parse(routeJson);
    const geojson: GeoJSON.FeatureCollection<GeoJSON.Geometry> = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.map((p) => [p.lng, p.lat]) } }],
    };
    const src = map.getSource('route') as maplibregl.GeoJSONSource | undefined;
    if (!src) {
      map.addSource('route', { type: 'geojson', data: geojson });
      map.addLayer({
        id: 'route-line', type: 'line', source: 'route',
        paint: { 'line-color': '#E9720F', 'line-width': 3.5, 'line-opacity': 0.9 },
      });
    } else {
      src.setData(geojson);
    }
  }, [routeJson]);

  return (
    <div
      ref={boxRef}
      className={`relative overflow-hidden rounded-xl border border-line bg-[#E7EDE8] ${className}`}
      style={{ height }}
    />
  );
}
