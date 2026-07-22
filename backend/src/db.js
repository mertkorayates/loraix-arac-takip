/**
 * SQLite katmani — better-sqlite3, senkron API (single-threaded Node icin pratik).
 * DB dosyasi: backend/data/loraix.db
 */
import Database from 'better-sqlite3';
import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: join(__dirname, '..', '..', '.env'), quiet: true });
const dataDir   = join(__dirname, '..', 'data');
mkdirSync(dataDir, { recursive: true });
const dbPath    = join(dataDir, 'loraix.db');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/* ===== Schema ===== */
db.exec(`
  CREATE TABLE IF NOT EXISTS devices (
    deveui         TEXT PRIMARY KEY,
    name           TEXT,
    first_seen     INTEGER NOT NULL,
    last_seen      INTEGER,
    last_lat       REAL,
    last_lon       REAL,
    last_alt_m     INTEGER,
    last_rssi      INTEGER,
    last_snr       REAL,
    last_fcnt      INTEGER,
    total_uplinks  INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS positions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    deveui          TEXT NOT NULL,
    lat             REAL NOT NULL,
    lon             REAL NOT NULL,
    alt_m           INTEGER,
    src             TEXT NOT NULL CHECK (src IN ('rt','batch')),
    device_uptime_s INTEGER,
    fcnt            INTEGER,
    rssi            INTEGER,
    snr             REAL,
    received_at     INTEGER NOT NULL,
    FOREIGN KEY (deveui) REFERENCES devices(deveui) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_positions_deveui_time
    ON positions(deveui, received_at DESC);

  CREATE TABLE IF NOT EXISTS uplinks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    deveui       TEXT NOT NULL,
    fcnt         INTEGER,
    fport        INTEGER,
    raw_hex      TEXT,
    decoded_json TEXT,
    rssi         INTEGER,
    snr          REAL,
    received_at  INTEGER NOT NULL,
    FOREIGN KEY (deveui) REFERENCES devices(deveui) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_uplinks_deveui_time
    ON uplinks(deveui, received_at DESC);

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
`);

/* Eski kurulumlari veri kaybetmeden yeni konum-durumu alanlarina tasir. */
const deviceColumns = new Set(
  db.prepare('PRAGMA table_info(devices)').all().map(c => c.name)
);
if (!deviceColumns.has('location_state')) {
  db.exec("ALTER TABLE devices ADD COLUMN location_state TEXT NOT NULL DEFAULT 'unknown'");
}
if (!deviceColumns.has('last_hdop')) {
  db.exec('ALTER TABLE devices ADD COLUMN last_hdop REAL');
}
if (!deviceColumns.has('last_position_at')) {
  db.exec('ALTER TABLE devices ADD COLUMN last_position_at INTEGER');
}
db.exec(`
  UPDATE devices
  SET location_state = 'gps'
  WHERE location_state = 'unknown' AND last_lat IS NOT NULL AND last_lon IS NOT NULL;

  UPDATE devices
  SET last_position_at = (
    SELECT MAX(received_at) FROM positions WHERE positions.deveui = devices.deveui
  )
  WHERE last_position_at IS NULL;
`);

/* ===== Settings KV helpers ===== */
const stmtGetSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
const stmtSetSetting = db.prepare(
  'INSERT INTO settings(key, value) VALUES (?, ?) ' +
  'ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);
export const getSetting = (k) => stmtGetSetting.get(k)?.value ?? null;
export const setSetting = (k, v) => stmtSetSetting.run(k, v);

/* Default MQTT settings — ilk acilista DB'ye yazilir, sonra UI'dan degistirilebilir.
 *   - mqtt:// → plain TCP, mqtts:// → TLS, ws://, wss:// → WebSocket
 *   - gps/+ topic'i devEUI bazli bizim broker yapilanmasi (ChirpStack 'application/+/...'
 *     yerine gps/<devEUI> kullaniyor)
 */
if (getSetting('mqtt.url') === null) {
  setSetting('mqtt.url',   process.env.LORAIX_MQTT_URL || '');
  setSetting('mqtt.topic', process.env.LORAIX_MQTT_TOPIC || 'gps/+');
  setSetting('mqtt.user',  process.env.LORAIX_MQTT_USER || '');
  setSetting('mqtt.pass',  process.env.LORAIX_MQTT_PASS || '');
}
if (!getSetting('online.threshold_s')) {
  setSetting('online.threshold_s', '120');   /* 2 dk uplink yoksa OFFLINE */
}
if (!getSetting('gps.max_hdop')) {
  setSetting('gps.max_hdop', '10');          /* 10'dan buyuk HDOP konum sayilmaz */
}

/* ===== Device upsert ===== */
const stmtUpsertDevice = db.prepare(`
  INSERT INTO devices (deveui, first_seen, last_seen, last_lat, last_lon, last_alt_m,
                       last_rssi, last_snr, last_fcnt, total_uplinks,
                       location_state, last_hdop, last_position_at)
  VALUES (@deveui, @now, @now, @lat, @lon, @alt_m, @rssi, @snr, @fcnt, 1,
          COALESCE(@location_state, 'unknown'), @hdop, @position_at)
  ON CONFLICT(deveui) DO UPDATE SET
    last_seen     = @now,
    last_lat      = COALESCE(@lat, last_lat),
    last_lon      = COALESCE(@lon, last_lon),
    last_alt_m    = COALESCE(@alt_m, last_alt_m),
    last_rssi     = @rssi,
    last_snr      = @snr,
    last_fcnt     = @fcnt,
    location_state = COALESCE(@location_state, location_state),
    last_hdop       = CASE
                        WHEN @location_state IS NOT NULL THEN @hdop
                        ELSE last_hdop
                      END,
    last_position_at = COALESCE(@position_at, last_position_at),
    total_uplinks = total_uplinks + 1
`);
export function upsertDevice(d) { stmtUpsertDevice.run(d); }

const stmtRenameDevice = db.prepare('UPDATE devices SET name = ? WHERE deveui = ?');
export function renameDevice(deveui, name) {
  stmtRenameDevice.run(name, deveui);
}

const stmtDeleteDevice = db.prepare('DELETE FROM devices WHERE deveui = ?');
export function deleteDevice(deveui) {
  stmtDeleteDevice.run(deveui);   /* CASCADE positions/uplinks */
}

/* ===== Positions ===== */
const stmtInsertPosition = db.prepare(`
  INSERT INTO positions (deveui, lat, lon, alt_m, src, device_uptime_s,
                         fcnt, rssi, snr, received_at)
  VALUES (@deveui, @lat, @lon, @alt_m, @src, @device_uptime_s,
          @fcnt, @rssi, @snr, @received_at)
`);
export function insertPosition(p) { return stmtInsertPosition.run(p).lastInsertRowid; }

const stmtPositionsForDevice = db.prepare(`
  SELECT * FROM positions
  WHERE deveui = ? AND received_at >= ?
  ORDER BY received_at DESC
  LIMIT ?
`);
export function getPositions(deveui, sinceMs = 0, limit = 1000) {
  return stmtPositionsForDevice.all(deveui, sinceMs, limit);
}

/* ===== Uplinks (raw audit) ===== */
const stmtInsertUplink = db.prepare(`
  INSERT INTO uplinks (deveui, fcnt, fport, raw_hex, decoded_json, rssi, snr, received_at)
  VALUES (@deveui, @fcnt, @fport, @raw_hex, @decoded_json, @rssi, @snr, @received_at)
`);
export function insertUplink(u) { stmtInsertUplink.run(u); }

const stmtRecentUplinks = db.prepare(`
  SELECT * FROM uplinks WHERE deveui = ?
  ORDER BY received_at DESC LIMIT ?
`);
export function getUplinks(deveui, limit = 50) {
  return stmtRecentUplinks.all(deveui, limit);
}

/* ===== Devices listesi (last position joined) ===== */
const stmtAllDevices = db.prepare(`SELECT * FROM devices ORDER BY last_seen DESC`);
export function getAllDevices() { return stmtAllDevices.all(); }

const stmtOneDevice = db.prepare(`SELECT * FROM devices WHERE deveui = ?`);
export function getDevice(deveui) { return stmtOneDevice.get(deveui); }

/* ===== Stats (toplam, online, son 24h uplink) ===== */
const stmtStats = db.prepare(`
  SELECT
    (SELECT COUNT(*) FROM devices)                              AS total,
    (SELECT COUNT(*) FROM devices WHERE last_seen >= ?)         AS online,
    /* Bu kurulumda uplink alinan cihaz fabrika gateway kapsamasindadir. */
    (SELECT COUNT(*) FROM devices WHERE last_seen >= ?)         AS in_factory,
    (SELECT COUNT(*) FROM uplinks WHERE received_at >= ?)       AS uplinks_24h,
    (SELECT COUNT(*) FROM positions WHERE received_at >= ?)     AS positions_24h
`);
export function getStats(onlineThresholdS = 120) {
  const now    = Date.now();
  const cutoff = now - onlineThresholdS * 1000;
  const day    = now - 24 * 3600 * 1000;
  return stmtStats.get(cutoff, cutoff, day, day);
}
