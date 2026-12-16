import "server-only";

// Rate limiting and body-size checks for the public POST endpoints.
//
// The limiter counts requests per IP in memory. On Netlify each function instance
// has its own memory, so this stops a single client hammering an endpoint but is not
// a global limit. For a hard limit, add a rate-limit rule in Netlify (Site
// configuration > Firewall / rate limiting) for /api/checkout and /api/withdrawal.

const hits = new Map<string, number[]>();

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

// Sliding window: at most `limit` requests per `windowMs` for this key.
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfterSeconds: Math.ceil((recent[0] + windowMs - now) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  // Keep the map small on long-lived instances
  if (hits.size > 5000) {
    hits.forEach((times, k) => {
      if (times.every((t) => now - t >= windowMs)) hits.delete(k);
    });
  }
  return { ok: true };
}

export function tooManyRequests(retryAfterSeconds: number): Response {
  return Response.json(
    { error: "Too many attempts. Please wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}

// Reads a JSON body of at most maxBytes. Returns undefined for anything else.
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return undefined;
  if (!request.headers.get("content-type")?.includes("application/json")) return undefined;
  const text = await request.text().catch(() => "");
  if (!text || text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
