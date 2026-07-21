/**
 * MQTT ingest worker — ChirpStack uplink topic'ini dinler, decode eder,
 * SQLite'a yazar, Socket.IO ile real-time broadcast yapar.
 */
import mqtt from 'mqtt';
import { b64ToHex, decodePayload } from './decoder.js';
import { getSetting, upsertDevice, insertPosition, insertUplink } from './db.js';
import { classifyRealtimeLocation, isValidCoordinate } from './location-quality.js';

let client       = null;
let currentState = 'disconnected';   /* disconnected | connecting | connected | error */
let lastError    = null;

const listeners  = new Set();    /* status change icin */

function notifyState() {
  const s = { state: currentState, error: lastError, ts: Date.now() };
  for (const fn of listeners) try { fn(s); } catch {}
}

export function onMqttState(fn)    { listeners.add(fn);    fn(getMqttState()); }
export function offMqttState(fn)   { listeners.delete(fn); }
export function getMqttState()     { return { state: currentState, error: lastError }; }

export function startMqtt(io) {
  if (client) {
    try { client.end(true); } catch {}
    client = null;
  }

  const url   = getSetting('mqtt.url');
  const topic = getSetting('mqtt.topic');
  const user  = getSetting('mqtt.user');
  const pass  = getSetting('mqtt.pass');

  if (!url || !topic) {
    currentState = 'disconnected';
    lastError = 'mqtt.url veya mqtt.topic ayarlanmadi';
    notifyState();
    return;
  }

  currentState = 'connecting';
  lastError    = null;
  notifyState();

  const opts = { keepalive: 30, clean: true, reconnectPeriod: 5000 };
  if (user) opts.username = user;
  if (pass) opts.password = pass;

  client = mqtt.connect(url, opts);

  client.on('connect', () => {
    currentState = 'connected';
    lastError    = null;
    notifyState();
    client.subscribe(topic, { qos: 0 }, (err) => {
      if (err) {
        lastError = `subscribe: ${err.message}`;
        notifyState();
      } else {
        console.log(`[MQTT] subscribed to ${topic}`);
      }
    });
  });

  client.on('reconnect', () => { currentState = 'connecting'; notifyState(); });
  client.on('close',     () => { currentState = 'disconnected'; notifyState(); });
  client.on('offline',   () => { currentState = 'disconnected'; notifyState(); });
  client.on('error', (err) => {
    currentState = 'error';
    lastError    = err.message;
    notifyState();
    console.error('[MQTT] error:', err.message);
  });

  client.on('message', (topic, payload) => {
    try {
      const msg = JSON.parse(payload.toString());
      handleUplink(topic, msg, io);
    } catch (e) {
      console.error('[MQTT] payload parse error:', e.message);
    }
  });
}

export function stopMqtt() {
  if (client) { try { client.end(true); } catch {} }
  client = null;
  currentState = 'disconnected';
  notifyState();
}

/* Uplink mesaj kaynaklari:
 *  A) ChirpStack v3 raw:   { devEUI, fCnt, fPort, data (base64), rxInfo[...] }
 *  B) ChirpStack v4 raw:   { deviceInfo:{devEui}, fCnt, fPort, data, rxInfo[...] }
 *  C) Pre-decoded JSON:    { frame_type, latitude, longitude, raw_hex, ... }
 *      → genelde aracı bir servis (Python decoder vs.) ChirpStack'i dinleyip
 *        gps/<devEUI> topic'ine yeniden publish ediyor.
 *
 * DevEUI birkaç yerden gelebilir: msg.devEUI, msg.deviceInfo.devEui, ya da topic.
 */
function deveuiFromTopic(topic) {
  if (!topic) return '';
  const parts = topic.split('/');
  /* application/+/device/<eui>/event/up */
  const di = parts.indexOf('device');
  if (di !== -1 && parts[di + 1]) return parts[di + 1];
  /* gps/<eui>  veya  loraix/<eui>/up  vb. → 16 hex segmentini bul */
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^[0-9a-fA-F]{16}$/.test(parts[i])) return parts[i];
  }
  return '';
}

function handleUplink(topic, msg, io) {
  const deveui = (msg.devEUI ||
                  msg.deviceInfo?.devEui || msg.deviceInfo?.devEUI ||
                  deveuiFromTopic(topic) || '').toUpperCase();
  if (!deveui) {
    console.warn(`[MQTT] DevEUI bulunamadi (topic=${topic})`);
    return;
  }

  /* Decode: pre-decoded mesaj ise direkt kullan, yoksa data/raw_hex'i decode et */
  let dec, hex = '';
  if (msg.frame_type && (msg.latitude !== undefined || msg.entries)) {
    /* Pre-decoded format */
    dec = msg;
    hex = msg.raw_hex || '';
  } else if (msg.raw_hex) {
    /* Ham hex verilmis ama decode edilmemis */
    hex = msg.raw_hex;
    dec = decodePayload(hex);
  } else {
    /* ChirpStack raw — base64 data field */
    hex = b64ToHex(msg.data || msg.payload || '');
    dec = decodePayload(hex);
  }

  const rx   = (msg.rxInfo && msg.rxInfo[0]) || {};
  const rssi = rx.rssi  ?? msg.rssi ?? null;
  const snr  = rx.snr   ?? rx.loRaSNR ?? msg.snr ?? null;
  const fcnt = msg.fCnt ?? msg.fcnt ?? null;
  const fport= msg.fPort ?? msg.fport ?? null;
  const now  = Date.now();
  const maxHdop = parseFloat(getSetting('gps.max_hdop') || '10');
  const rtLocation = dec.frame_type === 'realtime'
    ? classifyRealtimeLocation(dec, maxHdop)
    : null;

  /* === Device snapshot icin son geçerli konum === */
  let lastLat = null, lastLon = null, lastAlt = null;
  if (dec.frame_type === 'realtime' && rtLocation.gpsValid) {
    lastLat = dec.latitude; lastLon = dec.longitude; lastAlt = dec.altitude_m ?? null;
  } else if (dec.entries && dec.entries.length) {
    /* batch frame'in en son non-zero entry'sini al */
    for (let i = dec.entries.length - 1; i >= 0; i--) {
      const e = dec.entries[i];
      if (isValidCoordinate(e.lat, e.lon)) {
        lastLat = e.lat; lastLon = e.lon; lastAlt = e.alt_m ?? null;
        break;
      }
    }
  }

  upsertDevice({
    deveui, now,
    lat: lastLat, lon: lastLon, alt_m: lastAlt,
    location_state: rtLocation?.state ?? (lastLat != null ? 'gps' : null),
    hdop: rtLocation?.hdop ?? null,
    position_at: lastLat != null ? now : null,
    rssi, snr, fcnt,
  });

  insertUplink({
    deveui, fcnt, fport,
    raw_hex: hex,
    decoded_json: JSON.stringify(dec),
    rssi, snr, received_at: now,
  });

  /* === Konumlari kaydet === */
  const positions = [];
  if (dec.frame_type === 'realtime' && rtLocation.gpsValid) {
    positions.push({
      deveui, lat: dec.latitude, lon: dec.longitude,
      alt_m: dec.altitude_m ?? null,
      src: 'rt', device_uptime_s: null,
      fcnt, rssi, snr, received_at: now,
    });
  } else if (dec.entries && dec.entries.length) {
    for (const e of dec.entries) {
      if (!isValidCoordinate(e.lat, e.lon)) continue;
      positions.push({
        deveui, lat: e.lat, lon: e.lon, alt_m: e.alt_m ?? null,
        src: 'batch', device_uptime_s: e.ts_uptime_s ?? null,
        fcnt, rssi, snr, received_at: now,
      });
    }
  }
  for (const p of positions) {
    insertPosition(p);
    io.emit('position:new', p);
  }

  io.emit('uplink', {
    deveui, fcnt, fport, rssi, snr,
    received_at: now,
    decoded: dec,
    location_state: rtLocation?.state ?? null,
    location_reason: rtLocation?.reason ?? null,
  });
  io.emit('device:seen', {
    deveui, last_seen: now,
    location_state: rtLocation?.state ?? null,
  });
}
