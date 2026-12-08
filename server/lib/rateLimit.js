// Tiny in-memory rate limiter (per IP). Good enough for one server;
// use express-rate-limit with a shared store if you run several.
export function rateLimit({ windowMs, max, message = 'Too many requests, slow down a little' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.reset < now) hits.delete(ip);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.reset < now) hits.set(req.ip, (h = { count: 0, reset: now + windowMs }));
    if (++h.count > max) return res.status(429).json({ error: message });
    next();
  };
}
