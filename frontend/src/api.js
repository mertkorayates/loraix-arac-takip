async function req(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body:    body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText}: ${txt}`);
  }
  return res.json();
}

export const api = {
  stats:        () => req('GET', '/api/stats'),
  devices:      () => req('GET', '/api/devices'),
  device:       (eui) => req('GET', `/api/devices/${eui}`),
  positions:    (eui, since = 0, lim = 1000) => req('GET', `/api/devices/${eui}/positions?since=${since}&limit=${lim}`),
  uplinks:      (eui, lim = 50) => req('GET', `/api/devices/${eui}/uplinks?limit=${lim}`),
  renameDevice: (eui, name) => req('PATCH',  `/api/devices/${eui}`, { name }),
  deleteDevice: (eui) => req('DELETE', `/api/devices/${eui}`),
  getSettings:  () => req('GET', '/api/settings'),
  saveSettings: (s) => req('PUT', '/api/settings', s),
  mqttStatus:   () => req('GET', '/api/mqtt/status'),
  mqttRestart:  () => req('POST', '/api/mqtt/restart'),
};
