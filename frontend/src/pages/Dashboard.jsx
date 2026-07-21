import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { socket } from '../ws.js';
import StatCard from '../components/StatCard.jsx';
import Panel    from '../components/Panel.jsx';
import MapView  from '../components/MapView.jsx';
import DeviceRow from '../components/DeviceRow.jsx';

export default function Dashboard() {
  const [stats, setStats]     = useState(null);
  const [devices, setDevices] = useState([]);

  async function refresh() {
    try {
      const [s, d] = await Promise.all([api.stats(), api.devices()]);
      setStats(s);
      setDevices(d);
    } catch (e) { console.error(e); }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    socket.on('device:seen', refresh);
    socket.on('position:new', refresh);
    return () => { clearInterval(t);
                   socket.off('device:seen', refresh);
                   socket.off('position:new', refresh); };
  }, []);

  const onlineThr = stats?.online_threshold_s ?? 120;

  /* Her aracın yalnızca son güvenilir konumunu, kimliği ve canlılık durumuyla göster. */
  const livePoints = devices
    .filter(d => d.location_state !== 'gateway_coverage' &&
                 d.last_lat != null && d.last_lon != null)
    .map(d => {
      const isOnline = !!d.last_seen &&
        (Date.now() - d.last_seen) < onlineThr * 1000;
      return {
        id: d.deveui,
        deveui: d.deveui,
        name: d.name || d.deveui,
        lat: d.last_lat, lon: d.last_lon,
        alt_m: d.last_alt_m,
        src: isOnline ? 'online' : 'offline',
        status_label: isOnline ? 'ONLINE' : 'OFFLINE · son bilinen konum',
        fcnt: d.last_fcnt, rssi: d.last_rssi, snr: d.last_snr,
        received_at: d.last_position_at ?? d.last_seen,
      };
    });

  const total      = stats?.total ?? 0;
  const online     = stats?.online ?? 0;
  const inFactory  = stats?.in_factory ?? 0;
  const upl24      = stats?.uplinks_24h ?? 0;

  return (
    <div className="p-5 grid gap-5
                    grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]
                    lg:grid-rows-[auto_1fr] h-[calc(100vh-64px)]">

      <div className="lg:col-span-2 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Toplam Cihaz"    value={total}  sub="DB'de kayıtlı" />
        <StatCard label="Online Cihaz"    value={online} accent="ok"
                  sub={`son ${onlineThr}s içinde uplink`} />
        <StatCard label="Son 24 Saat — Uplink"  value={upl24} accent="info" />
        <StatCard label="Fabrika İçinde" value={inFactory} accent="warn"
                  sub="gateway var · geçerli GPS yok" />
      </div>

      <div className="bg-ink-surface border border-ink-border rounded-xl overflow-hidden flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-ink-border flex items-center gap-3">
          <h3 className="text-xs uppercase tracking-wider font-semibold">Filo Haritası</h3>
          <div className="ml-auto flex gap-3 text-[11px] text-ink-muted">
            <Legend color="#3FB950" label="Online araç" pulse />
            <Legend color="#8B949E" label="Offline · son bilinen" />
            <span className="text-signal-warn">Fabrikadakiler haritada gösterilmez</span>
          </div>
        </div>
        <div className="flex-1 min-h-[350px]">
          {livePoints.length > 0
            ? <MapView points={livePoints} showRoute={false} emphasizeLast={false} />
            : <EmptyMap />
          }
        </div>
      </div>

      <Panel title="Cihazlar" count={devices.length} className="min-h-[400px]">
        {devices.length === 0
          ? <Empty>Henüz uplink alınmadı.</Empty>
          : devices.slice(0, 50).map(d =>
              <DeviceRow key={d.deveui} device={d} onlineThresholdS={onlineThr} />)}
      </Panel>
    </div>
  );
}

function Legend({ color, label, pulse = false }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2.5 h-2.5 rounded-full ${pulse ? 'animate-pulse' : ''}`}
            style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
      {label}
    </span>
  );
}
function Empty({ children }) {
  return <div className="p-8 text-center text-ink-muted text-sm">{children}</div>;
}
function EmptyMap() {
  return (
    <div className="h-full flex items-center justify-center text-ink-muted text-sm">
      Cihaz konumu bekleniyor — MQTT bağlantısını <em>Ayarlar</em>'dan yapın.
    </div>
  );
}
