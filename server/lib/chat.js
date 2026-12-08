import { Match, User } from '../models/index.js';
import { readToken, tokenFromCookieHeader } from './auth.js';
import { deliverMessage } from './messaging.js';

// Real-time chat over Socket.IO. Each user joins a room "user:<id>" on every device.
export function setupChat(io) {
  io.use((socket, next) => {
    const uid = readToken(tokenFromCookieHeader(socket.handshake.headers.cookie));
    if (!uid) return next(new Error('unauthorized'));
    socket.uid = uid;
    next();
  });

  io.on('connection', (socket) => {
    socket.join('user:' + socket.uid);

    socket.on('message', async ({ matchId, body } = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const me = await User.findById(socket.uid);
        if (!me || me.banned) return reply({ error: 'Please log in' });
        if (!me.isPaid) return reply({ error: 'Unlock chat to send messages', code: 'PAYMENT_REQUIRED' });
        const match = await Match.findForUser(matchId, me._id);
        if (!match) return reply({ error: 'Match not found' });
        const text = String(body ?? '').trim().slice(0, 1000);
        if (!text) return reply({ error: 'Empty message' });

        await deliverMessage(match, me, text);
        reply({ ok: true });
      } catch (err) {
        console.error('chat error', err);
        reply({ error: 'Could not send, try again' });
      }
    });
  });
}
