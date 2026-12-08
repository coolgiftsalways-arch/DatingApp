import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Match, Swipe, User } from '../models/index.js';
import { config } from '../config.js';
import { hiddenSampleIds } from '../lib/samples.js';

const r = Router();

// Use one of my boosts: my profile goes to the front of decks for 30 minutes.
r.post('/boost', requireAuth, async (req, res) => {
  const me = req.user;
  if (me.isBoosted) return res.status(400).json({ error: 'You are already boosted' });
  const until = new Date(Date.now() + config.boostMinutes * 6e4);
  const used = await User.updateOne({ _id: me._id, boosts: { $gt: 0 } }, { $inc: { boosts: -1 }, $set: { boostUntil: until } });
  if (!used.modifiedCount) return res.status(402).json({ error: 'Get a boost to use this', code: 'BOOST_REQUIRED' });
  res.json({ user: (await User.findById(me._id)).toSelf() });
});

// People who liked me that I haven't swiped on yet. Everyone sees how many;
// Premium members see who they are.
r.get('/likes', requireAuth, async (req, res) => {
  const me = req.user;
  const [mine, matched, banned, hidden] = await Promise.all([
    Swipe.distinct('target', { swiper: me._id }),
    Match.find({ users: me._id }).select('users').lean(),
    User.distinct('_id', { banned: true }),
    hiddenSampleIds(),
  ]);
  const skip = new Set([...mine, ...matched.flatMap((m) => m.users), ...banned, ...hidden].map(String));
  const likes = (await Swipe.find({ target: me._id, liked: true }).sort({ superLike: -1, updatedAt: -1 }).limit(300).lean())
    .filter((s) => !skip.has(String(s.swiper)));

  if (!me.isPremium) return res.json({ count: likes.length, profiles: null });

  const people = new Map((await User.find({ _id: { $in: likes.map((s) => s.swiper) }, banned: { $ne: true } })).map((u) => [u.id, u]));
  res.json({
    count: likes.length,
    profiles: likes
      .map((s) => {
        const u = people.get(String(s.swiper));
        return u && { ...u.toPublic(), superLiked: s.superLike, sentMessage: Boolean(s.note), message: s.note && me.isPaid ? s.note : null };
      })
      .filter(Boolean),
  });
});

export default r;
