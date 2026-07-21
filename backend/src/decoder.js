/**
 * Loraix C3 tracker payload decoder — Python decoder.py'in JS karsiligi.
 *
 *  Realtime CTV (Milesight format, 31 byte):
 *    01 88 lat(4) lon(4)  — GPS
 *    02 82 alt(2)         — Altitude
 *    03 73 speed(2)/10    — km/h
 *    04 74 head(2)/10     — heading deg
 *    05 71 sats(1)        — satellite count
 *    06 67 hdop(1)/10
 *    07 75 fix_valid(1)
 *
 *  Batch frame (offline flush, store-and-forward):
 *    [0]   = 0xAA (start) | 0xBB (data) | 0xCC (end)
 *    [1]   = batch_id
 *    [2]   = total_frames (start) | seq (data/end)
 *    [3]   = n_entries
 *    [4..] = N x 14 byte entry { lat_e7(4) lon_e7(4) alt_m(2) ts_uptime_s(4) }
 */

function readI32LE(b, o) {
  let v = (b[o]) | (b[o+1] << 8) | (b[o+2] << 16) | (b[o+3] << 24);
  return v | 0;   /* sign-extend */
}
function readU32LE(b, o) {
  return ((b[o]) | (b[o+1] << 8) | (b[o+2] << 16) | (b[o+3] << 24)) >>> 0;
}
function readI16LE(b, o) {
  let v = b[o] | (b[o+1] << 8);
  if (v > 0x7FFF) v -= 0x10000;
  return v;
}
function readU16LE(b, o) { return b[o] | (b[o+1] << 8); }

export function hexToBytes(hex) {
  if (!hex) return [];
  const a = [];
  for (let i = 0; i < hex.length; i += 2) {
    a.push(parseInt(hex.substr(i, 2), 16));
  }
  return a;
}

export function b64ToHex(b64) {
  try {
    const buf = Buffer.from(b64, 'base64');
    return buf.toString('hex').toUpperCase();
  } catch { return ''; }
}

export function decodePayload(hex) {
  const d = hexToBytes(hex);
  if (!d.length) return { error: 'empty' };
  if ([0xAA, 0xBB, 0xCC].includes(d[0])) return decodeBatch(d);
  return decodeRT(d);
}

function decodeBatch(d) {
  const types = { 0xAA: 'batch_start', 0xBB: 'batch_data', 0xCC: 'batch_end' };
  const out = {
    frame_type: types[d[0]],
    batch_id:   '0x' + d[1].toString(16).padStart(2, '0').toUpperCase(),
    n_entries:  d[3],
    entries:    [],
  };
  if (d[0] === 0xAA) {
    out.total_frames = d[2];
    out.is_start = true;
    out.is_end   = (d[2] === 1);
  } else {
    out.seq = d[2];
    out.is_end = (d[0] === 0xCC);
  }
  let off = 4;
  for (let k = 0; k < d[3]; k++) {
    if (off + 14 > d.length) { out.error = 'truncated'; break; }
    out.entries.push({
      lat:         readI32LE(d, off)   / 1e7,
      lon:         readI32LE(d, off+4) / 1e7,
      alt_m:       readI16LE(d, off+8),
      ts_uptime_s: readU32LE(d, off+10),
    });
    off += 14;
  }
  if (out.entries.length) {
    const last = out.entries[out.entries.length - 1];
    out.latitude  = last.lat;
    out.longitude = last.lon;
  }
  return out;
}

function decodeRT(d) {
  const out = { frame_type: 'realtime' };
  let i = 0;
  while (i + 1 < d.length) {
    const ch = d[i], ty = d[i+1]; i += 2;
    if      (ch === 0x01 && ty === 0x88) {
      if (i + 8 > d.length) break;
      out.latitude  = readI32LE(d, i) / 1e7;
      out.longitude = readI32LE(d, i+4) / 1e7;
      i += 8;
    }
    else if (ch === 0x02 && ty === 0x82) { out.altitude_m  = readI16LE(d, i); i += 2; }
    else if (ch === 0x03 && ty === 0x73) { out.speed_kmh   = readU16LE(d, i)/10; i += 2; }
    else if (ch === 0x04 && ty === 0x74) { out.heading_deg = readU16LE(d, i)/10; i += 2; }
    else if (ch === 0x05 && ty === 0x71) { out.satellites  = d[i]; i++; }
    else if (ch === 0x06 && ty === 0x67) { out.hdop        = d[i] / 10; i++; }
    else if (ch === 0x07 && ty === 0x75) { out.fix_valid   = (d[i] === 1); i++; }
    else break;
  }
  return out;
}
