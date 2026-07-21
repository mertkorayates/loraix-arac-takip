import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { socket } from './ws.js';
import { api } from './api.js';
import Dashboard    from './pages/Dashboard.jsx';
import Devices      from './pages/Devices.jsx';
import DeviceDetail from './pages/DeviceDetail.jsx';
import Settings     from './pages/Settings.jsx';

export default function App() {
  const [mqttState, setMqttState] = useState({ state: 'disconnected', error: null });

  useEffect(() => {
    api.mqttStatus().then(setMqttState).catch(() => {});
    const onState = (s) => setMqttState(s);
    socket.on('mqtt:status', onState);
    return () => socket.off('mqtt:status', onState);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-gradient-to-r from-brand to-brand-light shadow-lg sticky top-0 z-30">
        <div className="px-6 py-3 flex items-center gap-4">
          <img src="/loraix-logo-white.svg" alt="Loraix" className="h-7" />
          <span className="text-[10px] uppercase tracking-widest text-white/60 border border-white/20 rounded-full px-2 py-0.5">
            Console
          </span>

          <nav className="ml-8 flex gap-1">
            <NavBtn to="/dashboard">Genel Bakış</NavBtn>
            <NavBtn to="/devices">Cihazlar</NavBtn>
            <NavBtn to="/settings">Ayarlar</NavBtn>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <MqttStatePill state={mqttState.state} error={mqttState.error} />
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0">
        <Routes>
          <Route path="/"            element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"   element={<Dashboard />} />
          <Route path="/devices"     element={<Devices />} />
          <Route path="/devices/:eui" element={<DeviceDetail />} />
          <Route path="/settings"    element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}

function NavBtn({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-3 py-1.5 rounded-md text-sm font-medium transition-colors ` +
        (isActive
          ? 'bg-white/20 text-white'
          : 'text-white/70 hover:text-white hover:bg-white/10')
      }
    >
      {children}
    </NavLink>
  );
}

function MqttStatePill({ state, error }) {
  const map = {
    connected:    { bg: 'bg-signal-ok/15  text-signal-ok  border-signal-ok/30',  dot: 'bg-signal-ok shadow-[0_0_6px] shadow-signal-ok' },
    connecting:   { bg: 'bg-signal-warn/15 text-signal-warn border-signal-warn/30', dot: 'bg-signal-warn animate-pulse' },
    error:        { bg: 'bg-signal-bad/15  text-signal-bad  border-signal-bad/30', dot: 'bg-signal-bad' },
    disconnected: { bg: 'bg-white/10 text-white/70 border-white/20', dot: 'bg-white/40' },
  };
  const m = map[state] || map.disconnected;
  return (
    <div title={error || ''}
         className={`flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium ${m.bg}`}>
      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
      <span className="uppercase tracking-wide">MQTT · {state}</span>
    </div>
  );
}
