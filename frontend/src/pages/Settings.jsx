import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Settings() {
  const [s, setS]   = useState(null);
  const [pass, setPass] = useState('');
  const [savedAt, setSavedAt] = useState(null);
  const [err, setErr]   = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.getSettings().then(setS).catch(e => setErr(e.message)); }, []);

  async function save() {
    setBusy(true); setErr(null);
    try {
      const body = {
        mqtt: {
          url: s.mqtt.url, topic: s.mqtt.topic, user: s.mqtt.user,
          ...(pass ? { pass } : {}),
        },
        online_threshold_s: s.online_threshold_s,
        gps_max_hdop: s.gps_max_hdop,
      };
      await api.saveSettings(body);
      await api.mqttRestart();
      setSavedAt(new Date());
      setPass('');
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  if (!s) return <div className="p-6 text-ink-muted">Yükleniyor…</div>;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h2 className="text-xl font-semibold mb-1">Ayarlar</h2>
      <p className="text-sm text-ink-muted mb-6">
        MQTT broker bağlantısı (ChirpStack uplink topic'i). Yerel kuruluma dair tüm ayarlar.
      </p>

      <Section title="MQTT Broker">
        <Field label="WebSocket URL"
               hint="Mosquitto/EMQX WS port. ChirpStack same-host: ws://localhost:8083/mqtt">
          <input value={s.mqtt.url}
                 onChange={e => setS({ ...s, mqtt: { ...s.mqtt, url: e.target.value } })}
                 className="i-input" placeholder="ws://broker:8083/mqtt" />
        </Field>
        <Field label="Topic"
               hint="ChirpStack default uplink: application/+/device/+/event/up">
          <input value={s.mqtt.topic}
                 onChange={e => setS({ ...s, mqtt: { ...s.mqtt, topic: e.target.value } })}
                 className="i-input" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Kullanıcı (opsiyonel)">
            <input value={s.mqtt.user}
                   onChange={e => setS({ ...s, mqtt: { ...s.mqtt, user: e.target.value } })}
                   className="i-input" autoComplete="username" />
          </Field>
          <Field label="Parola"
                 hint={s.mqtt.pass_set ? 'Kayıtlı — değiştirmek için yeni değer gir' : 'Kayıtlı değil'}>
            <input type="password"
                   value={pass} onChange={e => setPass(e.target.value)}
                   className="i-input"
                   placeholder={s.mqtt.pass_set ? '••••••••' : ''}
                   autoComplete="new-password" />
          </Field>
        </div>
      </Section>

      <Section title="Davranış">
        <Field label="Online eşik (saniye)"
               hint="Cihaz son uplink'inden bu kadar süre geçince OFFLINE sayılır.">
          <input type="number" min={30} max={3600}
                 value={s.online_threshold_s}
                 onChange={e => setS({ ...s, online_threshold_s: parseInt(e.target.value || '120', 10) })}
                 className="i-input w-32" />
        </Field>
        <Field label="Maksimum geçerli HDOP"
               hint="Bu değerin üzerindeki GPS ölçümü kaydedilmez; cihaz gateway kapsamasında/fabrika içinde gösterilir.">
          <input type="number" min={0.1} max={25.5} step={0.1}
                 value={s.gps_max_hdop ?? 10}
                 onChange={e => setS({ ...s, gps_max_hdop: parseFloat(e.target.value || '10') })}
                 className="i-input w-32" />
        </Field>
      </Section>

      <div className="flex items-center gap-3 mt-2">
        <button onClick={save} disabled={busy}
                className="bg-brand hover:bg-brand-light text-white px-5 py-2 rounded-md
                           text-sm font-medium disabled:opacity-50">
          {busy ? 'Kaydediliyor…' : 'Kaydet ve Yeniden Bağlan'}
        </button>
        {savedAt && <span className="text-xs text-signal-ok">
          ✓ {savedAt.toLocaleTimeString()} kaydedildi
        </span>}
        {err && <span className="text-xs text-signal-bad">{err}</span>}
      </div>

    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mb-6 bg-ink-surface border border-ink-border rounded-xl p-5">
      <h3 className="text-xs uppercase tracking-wider font-semibold mb-4 text-ink-muted">
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <div className="text-xs font-medium text-ink-text mb-1.5">{label}</div>
      {children}
      {hint && <div className="text-[11px] text-ink-muted mt-1">{hint}</div>}
    </label>
  );
}
