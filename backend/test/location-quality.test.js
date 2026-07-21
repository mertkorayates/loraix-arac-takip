import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRealtimeLocation, isValidCoordinate } from '../src/location-quality.js';

test('gecerli fix ve HDOP GPS konumu uretir', () => {
  const result = classifyRealtimeLocation({
    fix_valid: true, hdop: 1.4, latitude: 41.01, longitude: 29.02,
  }, 10);
  assert.equal(result.gpsValid, true);
  assert.equal(result.state, 'gps');
});

test('sayisal fix_valid de kabul edilir', () => {
  assert.equal(classifyRealtimeLocation({
    fix_valid: 1, hdop: 2, latitude: 41, longitude: 29,
  }).gpsValid, true);
});

test('yuksek HDOP konumu reddeder ve gateway kapsamasi sayar', () => {
  const result = classifyRealtimeLocation({
    fix_valid: true, hdop: 25.5, latitude: 41.01, longitude: 29.02,
  }, 10);
  assert.equal(result.gpsValid, false);
  assert.equal(result.state, 'gateway_coverage');
  assert.equal(result.reason, 'hdop_invalid');
});

test('eksik HDOP veya gecersiz koordinat konum uretmez', () => {
  assert.equal(classifyRealtimeLocation({
    fix_valid: true, latitude: 41, longitude: 29,
  }).gpsValid, false);
  assert.equal(isValidCoordinate(0, 0), false);
  assert.equal(isValidCoordinate(91, 29), false);
});
