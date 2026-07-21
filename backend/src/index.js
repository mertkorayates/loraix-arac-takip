/**
 * Loraix Console — bootstrap.
 * Fastify HTTP + Socket.IO + MQTT ingest. Tek port (3001), local only.
 *
 * Production: frontend/dist mevcutsa serve eder (single-binary deneyimi).
 * Dev: Vite dev server 5173'te ayri calisir, /api ve /socket.io'yu proxy'ler.
 */
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { Server as SocketIO } from 'socket.io';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';

import apiRoutes        from './routes/api.js';
import { startMqtt, onMqttState } from './mqtt-ingest.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT      = parseInt(process.env.PORT || '3001', 10);
const HOST      = process.env.HOST || '127.0.0.1';

const fastify = Fastify({ logger: { level: 'info' } });

/* CORS — sadece dev icin Vite (5173) gerekli */
fastify.addHook('onRequest', async (req, reply) => {
  reply.header('Access-Control-Allow-Origin',  '*');
  reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
});
fastify.options('/*', async (_, reply) => reply.code(204).send());

/* Static frontend (production build) */
const distDir = join(__dirname, '..', '..', 'frontend', 'dist');
if (existsSync(distDir)) {
  await fastify.register(fastifyStatic, { root: distDir, prefix: '/' });
  /* SPA fallback — / disinda eslesmeyen GET'leri index.html'e dondur */
  fastify.setNotFoundHandler((req, reply) => {
    if (req.method === 'GET' && !req.url.startsWith('/api') && !req.url.startsWith('/socket.io')) {
      return reply.sendFile('index.html');
    }
    reply.code(404).send({ error: 'not_found' });
  });
} else {
  fastify.log.warn(`[INIT] frontend/dist yok — npm run build yapmadan dev modunda calistir.`);
}

/* Socket.IO — fastify.server'a baglan, decorate (listen'den ÖNCE) */
const io = new SocketIO({
  cors: { origin: '*', methods: ['GET','POST'] },
  path: '/socket.io',
});
fastify.decorate('io', io);

io.on('connection', (socket) => {
  fastify.log.info(`[WS] client connected (${socket.id})`);
  socket.emit('hello', { service: 'loraix-console', ts: Date.now() });
});

/* API */
await fastify.register(apiRoutes);

/* fastify.server hazir — io'yu attach et, sonra listen */
await fastify.ready();
io.attach(fastify.server);

await fastify.listen({ port: PORT, host: HOST });
console.log(`\n  ┌─────────────────────────────────────────────────────────┐`);
console.log(`  │   Loraix Console  →  http://${HOST}:${PORT}                │`);
console.log(`  │   API base         →  /api                              │`);
console.log(`  │   WebSocket        →  /socket.io                        │`);
console.log(`  └─────────────────────────────────────────────────────────┘\n`);

/* MQTT state'i tum WS client'larina yay */
onMqttState((s) => io.emit('mqtt:status', s));

/* MQTT'yi kayitli ayarlarla baslat */
startMqtt(io);

/* Graceful shutdown */
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    fastify.log.info(`[INIT] ${sig} alindi, kapatiliyor...`);
    try { await fastify.close(); } catch {}
    process.exit(0);
  });
}
