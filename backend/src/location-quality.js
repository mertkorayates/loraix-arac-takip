export const DEFAULT_MAX_HDOP = 10;

export function isValidCoordinate(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 &&
    !(lat === 0 && lon === 0);
}

export function classifyRealtimeLocation(decoded, maxHdop = DEFAULT_MAX_HDOP) {
  const hdop = Number(decoded?.hdop);
  const limit = Number.isFinite(Number(maxHdop)) && Number(maxHdop) > 0
    ? Number(maxHdop)
    : DEFAULT_MAX_HDOP;

  const hdopValid = Number.isFinite(hdop) && hdop > 0 && hdop <= limit;
  const fixValid = decoded?.fix_valid === true || decoded?.fix_valid === 1;
  const coordinateValid = isValidCoordinate(decoded?.latitude, decoded?.longitude);
  const gpsValid = fixValid && hdopValid && coordinateValid;

  return {
    gpsValid,
    hdop: Number.isFinite(hdop) ? hdop : null,
    state: gpsValid ? 'gps' : 'gateway_coverage',
    reason: !fixValid
      ? 'fix_invalid'
      : !hdopValid
        ? 'hdop_invalid'
        : !coordinateValid
          ? 'coordinate_invalid'
          : null,
  };
}
