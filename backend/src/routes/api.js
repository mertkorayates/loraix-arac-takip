/**
 * REST API endpoints — Fastify plugin.
 * /api/devices, /api/devices/:eui, /api/devices/:eui/positions,
 * /api/stats, /api/settings, /api/mqtt/status, /api/mqtt/restart
 */
import {
  getAllDevices, getDevice, getPositions, getUplinks,
  getStats, getSetting, setSetting,
  renameDevice, deleteDevice,
} from '../db.js';
import { startMqtt, getMqttState } from '../mqtt-ingest.js';

export default async function apiRoutes(fastify, opts) {
  /* ===== Stats (dashboard ozet) ===== */
  fastify.get('/api/stats', async () => {
    const thr = parseInt(getSetting('online.threshold_s') || '120', 10);
    const s = getStats(thr);
    return {
      ...s,
      online_threshold_s: thr,
      gps_max_hdop: parseFloat(getSetting('gps.max_hdop') || '10'),
    };
  });

  /* ===== Devices ===== */
  fastify.get('/api/devices', async () => {
    return getAllDevices();
  });

  fastify.get('/api/devices/:eui', async (req, reply) => {
    const d = getDevice(req.params.eui.toUpperCase());
    if (!d) { reply.code(404); return { error: 'not_found' }; }
    return d;
  });

  fastify.patch('/api/devices/:eui', async (req, reply) => {
    const eui = req.params.eui.toUpperCase();
    const { name } = req.body ?? {};
    if (typeof name !== 'string') { reply.code(400); return { error: 'name_required' }; }
    renameDevice(eui, name.trim() || null);
    return { ok: true };
  });

  fastify.delete('/api/devices/:eui', async (req) => {
    deleteDevice(req.params.eui.toUpperCase());
    return { ok: true };
  });

  fastify.get('/api/devices/:eui/positions', async (req) => {
    const eui   = req.params.eui.toUpperCase();
    const since = parseInt(req.query.since ?? '0', 10);
    const limit = Math.min(parseInt(req.query.limit ?? '1000', 10), 5000);
    return getPositions(eui, since, limit);
  });

  fastify.get('/api/devices/:eui/uplinks', async (req) => {
    const eui   = req.params.eui.toUpperCase();
    const limit = Math.min(parseInt(req.query.limit ?? '50', 10), 500);
    return getUplinks(eui, limit);
  });

  /* ===== Settings ===== */
  fastify.get('/api/settings', async () => ({
    mqtt: {
      url:   getSetting('mqtt.url')   ?? '',
      topic: getSetting('mqtt.topic') ?? '',
      user:  getSetting('mqtt.user')  ?? '',
      /* parolayi geri vermiyoruz — placeholder maskeleme */
      pass_set: !!getSetting('mqtt.pass'),
    },
    online_threshold_s: parseInt(getSetting('online.threshold_s') || '120', 10),
    gps_max_hdop: parseFloat(getSetting('gps.max_hdop') || '10'),
  }));

  fastify.put('/api/settings', async (req) => {
    const { mqtt = {}, online_threshold_s, gps_max_hdop } = req.body ?? {};
    if (mqtt.url   !== undefined) setSetting('mqtt.url',   mqtt.url);
    if (mqtt.topic !== undefined) setSetting('mqtt.topic', mqtt.topic);
    if (mqtt.user  !== undefined) setSetting('mqtt.user',  mqtt.user);
    if (mqtt.pass  !== undefined && mqtt.pass !== null) {
      setSetting('mqtt.pass', mqtt.pass);
    }
    if (online_threshold_s !== undefined) {
      setSetting('online.threshold_s', String(online_threshold_s));
    }
    if (gps_max_hdop !== undefined) {
      const value = Number(gps_max_hdop);
      if (!Number.isFinite(value) || value <= 0 || value > 25.5) {
        reply.code(400);
        return { error: 'gps_max_hdop_invalid' };
      }
      setSetting('gps.max_hdop', String(value));
    }
    return { ok: true };
  });

  /* ===== MQTT control ===== */
  fastify.get('/api/mqtt/status', async () => getMqttState());

  fastify.post('/api/mqtt/restart', async (req) => {
    startMqtt(fastify.io);
    return { ok: true };
  });
}
