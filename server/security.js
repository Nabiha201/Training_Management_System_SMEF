export const securityHeaders = (https) => (req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    ...(https ? { 'Strict-Transport-Security': 'max-age=15552000' } : {}),
  });
  next();
};

// Simple in-memory limit per visitor address. Enough for a single server process.
export function rateLimit(max, minutes) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 10000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
    let h = hits.get(req.ip);
    if (!h || h.until <= now) hits.set(req.ip, (h = { count: 0, until: now + minutes * 60_000 }));
    if (++h.count > max) return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    next();
  };
}

// A hosted copy shows a neutral name unless you set these yourself.
// Use an organisation's name only if you are authorised to.
export function branding(production) {
  const local = !production;
  return {
    siteName: process.env.SITE_NAME || (local ? 'SME Foundation Training Portal' : 'SME Training Portal'),
    orgName: process.env.ORG_NAME || (local ? 'ক্ষুদ্র ও মাঝারি শিল্প ফাউন্ডেশন' : 'প্রশিক্ষণ কর্মসূচি'),
    orgAddress: process.env.ORG_ADDRESS || (local ? 'ই-৫, সি-১, পশ্চিম আগারগাঁও, শের-এ-বাংলা নগর প্রশাসনিক এলাকা, ঢাকা-১২০৭' : ''),
    notice: process.env.SITE_NOTICE || 'Demonstration project with sample data. Not an official government website.',
  };
}
