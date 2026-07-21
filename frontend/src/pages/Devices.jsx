import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { socket } from '../ws.js';
import Panel from '../components/Panel.jsx';
import DeviceRow from '../components/DeviceRow.jsx';

export default function Devices() {
  const [devices, setDevices] = useState([]);
  const [thr, setThr] = useState(120);
  const [filter, setFilter] = useState('');

  async function refresh() {
    try {
      const [d, s] = await Promise.all([api.devices(), api.stats()]);
      setDevices(d);
      setThr(s.online_threshold_s ?? 120);
    } catch (e) { console.error(e); }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 7000);
    socket.on('device:seen', refresh);
    return () => { clearInterval(t); socket.off('device:seen', refresh); };
  }, []);

  const f = filter.trim().toLowerCase();
  const filtered = f
    ? devices.filter(d =>
        d.deveui.toLowerCase().includes(f) ||
        (d.name || '').toLowerCase().includes(f))
    : devices;

  return (
    <div className="p-5 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-xl font-semibold">Cihazlar</h2>
        <span className="text-sm text-ink-muted">{devices.length} kayıtlı</span>
        <input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="DevEUI veya isim ile ara…"
          className="ml-auto bg-ink-surface border border-ink-border rounded-md
                     px-3 py-1.5 text-sm w-72 focus:outline-none focus:border-brand-accent"
        />
      </div>
      <Panel>
        {filtered.length === 0
          ? <div className="p-10 text-center text-ink-muted text-sm">
              {devices.length === 0
                ? 'Henüz cihaz yok — MQTT bağlantısı kurulduğunda buraya düşer.'
                : 'Filtre ile eşleşen cihaz yok.'}
            </div>
          : filtered.map(d =>
              <DeviceRow key={d.deveui} device={d} onlineThresholdS={thr} />)}
      </Panel>
    </div>
  );
}
