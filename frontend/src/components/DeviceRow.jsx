import { Link } from 'react-router-dom';

export default function DeviceRow({ device, onlineThresholdS = 120 }) {
  const isOnline = device.last_seen
    ? (Date.now() - device.last_seen) < onlineThresholdS * 1000
    : false;
  const seenAgo = device.last_seen
    ? formatAgo(Date.now() - device.last_seen)
    : '—';
  const inFactory = device.location_state === 'gateway_coverage';

  return (
    <Link to={`/devices/${device.deveui}`}
          className="block hover:bg-ink-surface2 transition-colors">
      <div className="px-4 py-3 border-b border-ink-border last:border-b-0
                      grid grid-cols-[auto_1fr_auto_auto_auto] items-center gap-4">
        <span className={`w-2.5 h-2.5 rounded-full
          ${isOnline ? 'bg-signal-ok shadow-[0_0_8px] shadow-signal-ok' : 'bg-ink-muted'}`} />
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">
            {device.name || device.deveui}
          </div>
          <div className="text-[10px] text-ink-muted font-mono truncate">
            {device.deveui}
          </div>
        </div>
        <div className="text-xs text-ink-muted hidden sm:block">
          {isOnline
            ? <span className={`font-medium ${inFactory ? 'text-signal-warn' : 'text-signal-ok'}`}>
                Fabrika içinde · {inFactory ? 'GPS yok' : 'GPS geçerli'}
              </span>
            : inFactory
              ? <span className="text-signal-warn font-medium">Son sinyal fabrikadan · GPS yok</span>
              : device.last_lat != null
                ? <span className="text-ink-muted">Son sinyal fabrikadan · GPS geçerli</span>
                : <span className="italic">konum yok</span>}
        </div>
        <div className="text-xs hidden md:block">
          {device.last_rssi != null
            ? <span><span className="text-ink-muted">RSSI </span>{device.last_rssi}</span>
            : '—'}
        </div>
        <div className={`text-xs font-medium ${isOnline ? 'text-signal-ok' : 'text-ink-muted'}`}>
          {isOnline ? 'ONLINE' : seenAgo}
        </div>
      </div>
    </Link>
  );
}

function formatAgo(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60)        return `${s} sn`;
  if (s < 3600)      return `${Math.floor(s/60)} dk`;
  if (s < 86400)     return `${Math.floor(s/3600)} sa`;
  return `${Math.floor(s/86400)} g`;
}
