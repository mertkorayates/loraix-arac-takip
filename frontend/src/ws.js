import { io } from 'socket.io-client';

/* Vite dev: ws://localhost:5173/socket.io → proxy → backend
 * Prod: aynı origin */
export const socket = io('/', {
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  autoConnect: true,
});

socket.on('connect',    () => console.log('[ws] connected'));
socket.on('disconnect', () => console.log('[ws] disconnected'));
