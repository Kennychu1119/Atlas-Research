import { createHash } from "node:crypto";

type RateBucket = { units: number; resetAt: number };
type GuardState = { buckets: Map<string, RateBucket>; inFlight: number; lastSweep: number };

type GuardOptions = {
  cost: number;
  maxBodyBytes: number;
};

export type AiRequestAdmission =
  | { ok: true; release: () => void }
  | { ok: false; response: Response };

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 5_000;
const globalGuard = globalThis as typeof globalThis & { __curiosityAtlasAiGuard?: GuardState };

function state() {
  globalGuard.__curiosityAtlasAiGuard ??= { buckets: new Map(), inFlight: 0, lastSweep: 0 };
  return globalGuard.__curiosityAtlasAiGuard;
}

function boundedInteger(name: string, fallback: number, minimum: number, maximum: number) {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) ? Math.min(maximum, Math.max(minimum, parsed)) : fallback;
}

function errorResponse(code: string, message: string, status: number, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify({ ok: false, error: { code, message } }), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function fingerprint(request: Request) {
  const forwarded = request.headers.get("x-vercel-forwarded-for")
    ?? request.headers.get("x-forwarded-for")
    ?? request.headers.get("x-real-ip")
    ?? "unknown";
  const address = forwarded.split(",")[0]?.trim().slice(0, 128) || "unknown";
  const agent = request.headers.get("user-agent")?.slice(0, 160) ?? "unknown";
  return createHash("sha256").update(`${address}|${agent}`).digest("hex").slice(0, 32);
}

function sweepBuckets(guard: GuardState, now: number) {
  if (now - guard.lastSweep < WINDOW_MS && guard.buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of guard.buckets) {
    if (bucket.resetAt <= now) guard.buckets.delete(key);
  }
  while (guard.buckets.size >= MAX_BUCKETS) {
    const oldest = guard.buckets.keys().next().value as string | undefined;
    if (!oldest) break;
    guard.buckets.delete(oldest);
  }
  guard.lastSweep = now;
}

export function admitAiRequest(request: Request, options: GuardOptions): AiRequestAdmission {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "application/json" && !mediaType?.endsWith("+json")) {
    return { ok: false, response: errorResponse("UNSUPPORTED_MEDIA_TYPE", "Send this request as application/json.", 415) };
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return { ok: false, response: errorResponse("FORBIDDEN", "Cross-origin AI requests are not allowed.", 403) };
      }
    } catch {
      return { ok: false, response: errorResponse("FORBIDDEN", "The request origin is invalid.", 403) };
    }
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const bytes = Number(contentLength);
    if (!Number.isFinite(bytes) || bytes < 0 || bytes > options.maxBodyBytes) {
      return { ok: false, response: errorResponse("PAYLOAD_TOO_LARGE", "The request body is too large.", 413) };
    }
  }

  const now = Date.now();
  const guard = state();
  sweepBuckets(guard, now);
  const limit = boundedInteger("AI_RATE_LIMIT_UNITS_PER_MINUTE", 12, 3, 120);
  const key = fingerprint(request);
  const current = guard.buckets.get(key);
  const bucket = !current || current.resetAt <= now ? { units: 0, resetAt: now + WINDOW_MS } : current;
  if (bucket.units + options.cost > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1_000));
    return {
      ok: false,
      response: errorResponse("RATE_LIMITED", "Too many AI requests. Please wait before trying again.", 429, {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1_000)),
      }),
    };
  }

  bucket.units += options.cost;
  guard.buckets.set(key, bucket);
  const maxConcurrent = boundedInteger("AI_MAX_CONCURRENT_REQUESTS", 6, 1, 20);
  if (guard.inFlight >= maxConcurrent) {
    bucket.units = Math.max(0, bucket.units - options.cost);
    return {
      ok: false,
      response: errorResponse("SERVER_BUSY", "The research service is busy. Please retry shortly.", 503, { "Retry-After": "2" }),
    };
  }

  guard.inFlight += 1;
  let released = false;
  return {
    ok: true,
    release: () => {
      if (released) return;
      released = true;
      guard.inFlight = Math.max(0, guard.inFlight - 1);
    },
  };
}
