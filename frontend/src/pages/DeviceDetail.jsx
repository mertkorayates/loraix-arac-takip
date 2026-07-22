import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api.js';
import { socket } from '../ws.js';
import StatCard  from '../components/StatCard.jsx';
import Panel     from '../components/Panel.jsx';
import MapView   from '../components/MapView.jsx';

const RANGES = [
  { label: '1 sa',  ms: 3600_000 },
  { label: '6 sa',  ms: 6 * 3600_000 },
  { label: '24 sa', ms: 24 * 3600_000 },
  { label: '7 gün', ms: 7 * 24 * 3600_000 },
  { label: 'Tümü',  ms: 0 },
];

export default function DeviceDetail() {
  const { eui } = useParams();
  const nav = useNavigate();

  const [device, setDevice]     = useState(null);
  const [points, setPoints]     = useState([]);
  const [uplinks, setUplinks]   = useState([]);
  const [range, setRange]       = useState(RANGES[2]);   /* 24sa default */
  const [thr, setThr]           = useState(120);
  const [maxHdop, setMaxHdop]   = useState(10);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput]     = useState('');

  async function refresh() {
    try {
      const [d, s] = await Promise.all([api.device(eui), api.stats()]);
      setDevice(d);
      setThr(s.online_threshold_s ?? 120);
      setMaxHdop(s.gps_max_hdop ?? 10);
      const since = range.ms ? Date.now() - range.ms : 0;
      const [p, u] = await Promise.all([
        api.positions(eui, since, 5000),
        api.uplinks(eui, 50),
      ]);
      /* DB DESC → harita için ASC sırala (polyline) */
      setPoints(p.slice().reverse());
      setUplinks(u);
    } catch (e) {
      console.error(e);
      if (String(e).includes('404')) nav('/devices');
    }
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000);
    const onPos = (p) => { if (p.deveui === eui) refresh(); };
    socket.on('position:new', onPos);
    return () => { clearInterval(t); socket.off('position:new', onPos); };
  }, [eui, range]);

  if (!device) return <div className="p-6 text-ink-muted">Yükleniyor…</div>;

  const isOnline = device.last_seen &&
    (Date.now() - device.last_seen) < thr * 1000;
  const rtCount    = points.filter(p => p.src === 'rt').length;
  const batchCount = points.filter(p => p.src === 'batch').length;
  const inFactory = device.location_state === 'gateway_coverage';

  async function saveName() {
    await api.renameDevice(eui, nameInput);
    setEditingName(false);
    refresh();
  }
  async function removeDevice() {
    if (!confirm(`${device.deveui} cihazını ve tüm verisini silmek istediğine emin misin?`)) return;
    await api.deleteDevice(eui);
    nav('/devices');
  }

  return (
    <div className="p-5 grid gap-4 h-[calc(100vh-64px)]
                    grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]
                    lg:grid-rows-[auto_auto_auto_1fr]">
      <div className="lg:col-span-2 flex items-center gap-3">
        <Link to="/devices" className="text-ink-muted hover:text-ink-text text-sm">← Cihazlar</Link>
        {editingName ? (
          <>
            <input value={nameInput} onChange={e => setNameInput(e.target.value)}
                   className="bg-ink-surface border border-brand-accent rounded-md
                              px-3 py-1 text-lg font-semibold focus:outline-none" />
            <button onClick={saveName}
                    className="bg-brand hover:bg-brand-light text-white text-sm
                               px-3 py-1 rounded-md">Kaydet</button>
            <button onClick={() => setEditingName(false)}
                    className="text-ink-muted text-sm hover:text-ink-text">İptal</button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold">{device.name || device.deveui}</h2>
            <button onClick={() => { setNameInput(device.name || ''); setEditingName(true); }}
                    className="text-ink-muted hover:text-ink-text text-xs">[isim ver]</button>
          </>
        )}
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border
                          ${isOnline
                              ? 'bg-signal-ok/10 text-signal-ok border-signal-ok/30'
                              : 'bg-ink-surface2 text-ink-muted border-ink-border'}`}>
          {isOnline ? '● ONLINE' : '○ OFFLINE'}
        </span>
        <span className="text-xs text-ink-muted font-mono">{device.deveui}</span>

        <button onClick={removeDevice}
                className="ml-auto text-signal-bad/80 hover:text-signal-bad text-xs">
          [cihazı sil]
        </button>
      </div>

      <div className={`lg:col-span-2 rounded-xl border px-4 py-3
                       ${inFactory
                         ? 'border-signal-warn/40 bg-signal-warn/10'
                         : 'border-signal-ok/30 bg-signal-ok/5'}`}>
        <div className={`text-sm font-semibold ${inFactory ? 'text-signal-warn' : 'text-signal-ok'}`}>
          {inFactory
            ? (isOnline ? 'Fabrika içinde · Gateway kapsamasında' : 'Son sinyal fabrika içinden')
            : device.location_state === 'gps'
              ? (isOnline ? 'Fabrika içinde · GPS geçerli' : 'Son sinyal fabrikadan · GPS geçerli')
              : 'Konum durumu bekleniyor'}
        </div>
        <div className="text-xs text-ink-muted mt-1">
          {inFactory
            ? <>Son paket alındığında GPS doğruluğu geçersizdi
                {device.last_hdop != null ? ` (HDOP ${device.last_hdop})` : ''}.
                Bu ölçüm konum geçmişine eklenmedi ve haritada gösterilmiyor.</>
            : <>Gateway bağlantısı ve GPS geçerli. Son konum haritada ve konum geçmişinde gösteriliyor
                {device.last_hdop != null ? ` (HDOP ${device.last_hdop})` : ''}.</>}
        </div>
      </div>

      <div className="lg:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Toplam Uplink"
                  value={device.total_uplinks ?? 0}
                  sub={`fCnt ${device.last_fcnt ?? '-'}`} />
        <StatCard label="Aralıkta RT"     value={rtCount} accent="info"
                  sub={range.label} />
        <StatCard label="Aralıkta Offline" value={batchCount} accent="warn"
                  sub="batch flush" />
        <StatCard label="Son Sinyal"
                  value={device.last_rssi != null ? `${device.last_rssi} dBm` : '—'}
                  sub={device.last_snr != null ? `SNR ${device.last_snr}` : ''}
                  accent={isOnline ? 'ok' : 'brand'} />
      </div>

      <div className="bg-ink-surface border border-ink-border rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-ink-border flex items-center gap-3 flex-wrap">
          <h3 className="text-xs uppercase tracking-wider font-semibold">Konum Geçmişi</h3>
          <div className="flex gap-1 ml-auto">
            {RANGES.map(r =>
              <button key={r.label}
                      onClick={() => setRange(r)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors
                        ${range.label === r.label
                          ? 'bg-brand text-white'
                          : 'bg-ink-surface2 text-ink-muted hover:bg-ink-border'}`}>
                {r.label}
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 min-h-[300px]">
          {points.length > 0
            ? <MapView points={points} showRoute />
            : <div className="h-full flex items-center justify-center text-ink-muted text-sm">
                Bu aralıkta konum yok.
              </div>}
        </div>
      </div>

      <Panel title="Son Uplink'ler" count={uplinks.length}>
        {uplinks.length === 0
          ? <div className="p-6 text-center text-ink-muted text-sm">Uplink yok.</div>
          : uplinks.map(u => <UplinkRow key={u.id} u={u} maxHdop={maxHdop} />)}
      </Panel>
    </div>
  );
}

function UplinkRow({ u, maxHdop }) {
  let dec = null;
  try { dec = JSON.parse(u.decoded_json); } catch {}
  const isBatch = dec?.frame_type?.startsWith('batch');
  const gpsInvalid = dec?.frame_type === 'realtime' &&
    (dec?.fix_valid !== true && dec?.fix_valid !== 1 ||
     !Number.isFinite(Number(dec?.hdop)) ||
     Number(dec?.hdop) <= 0 || Number(dec?.hdop) > maxHdop);
  const t = new Date(u.received_at).toLocaleTimeString();

  return (
    <details className="px-3 py-2 border-b border-ink-border last:border-b-0">
      <summary className={`cursor-pointer text-xs flex items-center gap-2
                            ${isBatch ? '' : ''}`}>
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold
          ${isBatch ? 'bg-signal-warn/20 text-signal-warn'
                    : 'bg-signal-info/20 text-signal-info'}`}>
          {isBatch ? 'BATCH' : 'RT'}
        </span>
        <span className="text-ink-muted">{t}</span>
        <span className="text-ink-text/80 font-mono">fCnt {u.fcnt ?? '-'}</span>
        <span className="text-ink-muted ml-auto">RSSI {u.rssi ?? '-'}</span>
        {gpsInvalid && <span className="text-signal-warn">GPS geçersiz</span>}
      </summary>
      <pre className="mt-2 bg-ink-bg rounded p-2 text-[10px] font-mono
                      text-ink-text/80 overflow-x-auto">{
        JSON.stringify(dec, null, 2)
      }</pre>
    </details>
  );
}
