function rateLimit({ limit, windowMs, message = "Too many requests. Try again later." }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let bucket = buckets.get(key);
    if (!bucket || now - bucket.start >= windowMs) {
      bucket = { start: now, count: 0 };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.start + windowMs - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    if (buckets.size > 10000) {
      for (const [address, item] of buckets)
        if (now - item.start >= windowMs) buckets.delete(address);
    }
    return next();
  };
}

export { rateLimit };
