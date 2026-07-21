import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, LayersControl, CircleMarker, Polyline, Popup, Tooltip, useMap } from 'react-leaflet';

/* === Harita tile katmanlari ===
 * Default: Voyager (acik tonlu, sokak isimleri net).
 * Kullanici sag-ust kosedeki katman secici (Leaflet built-in) ile diger
 * tile'lara gecebilir. Tum tile'lar ucretsiz, API key gerekmez. */
const BASE_LAYERS = [
  {
    id: 'voyager',
    name: 'Voyager (acik)',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attr: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'positron',
    name: 'Positron (beyaz minimal)',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attr: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxZoom: 19,
  },
  {
    id: 'satellite',
    name: 'Uydu (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
    subdomains: '',
    maxZoom: 19,
  },
  {
    id: 'dark',
    name: 'Koyu (Dark Matter)',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attr: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
];

const COLORS = {
  rt:    '#58A6FF',
  batch: '#F0883E',
  online: '#3FB950',
  offline:'#8B949E',
  last:  '#3FB950',
};

const SOURCE_LABELS = {
  rt: 'REAL-TIME',
  batch: 'OFFLINE BATCH',
  online: 'ONLINE',
  offline: 'OFFLINE',
};

/* Tüm noktaları kapsayacak şekilde otomatik fit */
function FitToBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const lls = points.map(p => [p.lat, p.lon]);
    const bounds = lls.length === 1
      ? [lls[0], lls[0]]
      : lls;
    try { map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 }); }
    catch {}
  }, [points.length]);
  return null;
}

/**
 * MapView
 *  - points:      [{ lat, lon, alt_m, src ('rt'|'batch'), received_at, fcnt, ... }]
 *  - showRoute:   true ise polyline çizer
 *  - center:      [lat, lon] (default Istanbul)
 *  - emphasizeLast: en son nokta için yeşil halka
 */
export default function MapView({
  points = [], showRoute = true,
  center = [41.0, 29.0], zoom = 13, emphasizeLast = true,
}) {
  const last = points[points.length - 1];
  const route = useMemo(() => points.map(p => [p.lat, p.lon]), [points]);

  return (
    <MapContainer center={center} zoom={zoom}
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom>
      <LayersControl position="topright" collapsed={true}>
        {BASE_LAYERS.map((layer, idx) => (
          <LayersControl.BaseLayer key={layer.id} name={layer.name} checked={idx === 0}>
            <TileLayer
              url={layer.url}
              attribution={layer.attr}
              subdomains={layer.subdomains || 'abc'}
              maxZoom={layer.maxZoom}
            />
          </LayersControl.BaseLayer>
        ))}
      </LayersControl>
      {showRoute && route.length > 1 && (
        <Polyline positions={route}
                  pathOptions={{ color: '#4F5BAB', weight: 2, opacity: 0.6, dashArray: '4 6' }} />
      )}
      {points.map((p, i) => (
        <CircleMarker
          key={p.id ?? `${p.received_at}-${i}`}
          center={[p.lat, p.lon]}
          radius={5}
          pathOptions={{
            color: COLORS[p.src] || COLORS.rt,
            fillColor: COLORS[p.src] || COLORS.rt,
            fillOpacity: 0.7,
            weight: 2,
          }}
        >
          {p.name && <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
            {p.name}
          </Tooltip>}
          <Popup>
            <PopupBody p={p} />
          </Popup>
        </CircleMarker>
      ))}
      {emphasizeLast && last && (
        <CircleMarker
          center={[last.lat, last.lon]}
          radius={9}
          pathOptions={{
            color: COLORS.last, fillColor: COLORS.last,
            fillOpacity: 0.4, weight: 3,
          }}
        >
          <Popup>
            <PopupBody p={last} title="Son konum" />
          </Popup>
        </CircleMarker>
      )}
      <FitToBounds points={points} />
    </MapContainer>
  );
}

function PopupBody({ p, title }) {
  const t = p.received_at ? new Date(p.received_at).toLocaleString() : '-';
  const color = COLORS[p.src] || COLORS.rt;
  return (
    <div style={{ minWidth: 200 }}>
      {(title || p.name) && <div style={{ fontWeight: 600, marginBottom: 4 }}>{title || p.name}</div>}
      {p.deveui && <div style={{ color: '#8B949E', fontSize: 11, marginBottom: 4 }}>{p.deveui}</div>}
      <div><b style={{ color }}>
        {SOURCE_LABELS[p.src] || (p.src || '?').toUpperCase()}
      </b>{p.fcnt != null && <> · fCnt {p.fcnt}</>}</div>
      {p.status_label && <div>{p.status_label}</div>}
      <div>{p.lat?.toFixed(7)}, {p.lon?.toFixed(7)}</div>
      {p.alt_m != null && <div>Alt: {p.alt_m} m</div>}
      {p.rssi != null  && <div>RSSI {p.rssi} dBm · SNR {p.snr ?? '-'}</div>}
      {p.device_uptime_s != null && <div>↑ Cihaz uptime: {p.device_uptime_s}s</div>}
      <div style={{ color: '#8B949E', marginTop: 4 }}>{t}</div>
    </div>
  );
}
