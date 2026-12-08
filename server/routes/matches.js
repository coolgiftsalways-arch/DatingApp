import { Router } from 'express';
import { requireAuth, requirePaid } from '../middleware/auth.js';
import { User, Match, Message, Swipe } from '../models/index.js';
import { sampleFilter } from '../lib/samples.js';

const r = Router();

r.get('/', requireAuth, async (req, res) => {
  const me = req.user;
  const matches = await Match.find({ users: me._id }).sort({ updatedAt: -1 }).lean();
  const otherIds = matches.map((m) => m.users.find((u) => String(u) !== me.id));
  const others = new Map((await User.find({ _id: { $in: otherIds }, banned: { $ne: true }, ...(await sampleFilter()) })).map((u) => [u.id, u]));

  res.json({
    matches: matches
      .map((m) => {
        const other = others.get(String(m.users.find((u) => String(u) !== me.id)));
        if (!other) return null;
        const last = m.lastMessage?.body;
        return {
          id: String(m._id),
          user: other.toPublic(),
          // Free users can see that they got a message, but not what it says.
          lastMessage: !last ? null : me.isPaid ? last : '🔒 New message',
        };
      })
      .filter(Boolean),
  });
});

r.delete('/:id', requireAuth, async (req, res) => {
  const m = await Match.findForUser(req.params.id, req.user._id);
  if (!m) return res.status(404).json({ error: 'Match not found' });
  await Message.deleteMany({ match: m._id });
  await m.deleteOne();
  await Swipe.updateOne({ swiper: req.user._id, target: m.otherUser(req.user._id) }, { liked: false });
  res.json({ ok: true });
});

r.get('/:id/messages', requireAuth, requirePaid, async (req, res) => {
  const m = await Match.findForUser(req.params.id, req.user._id);
  if (!m) return res.status(404).json({ error: 'Match not found' });
  const msgs = await Message.find({ match: m._id }).sort({ createdAt: -1 }).limit(200);
  res.json({ messages: msgs.reverse().map((x) => x.toClient()) });
});

export default r;
