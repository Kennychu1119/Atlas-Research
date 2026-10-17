import assert from "node:assert/strict";
import test from "node:test";
import { admitAiRequest } from "../src/lib/api-guard.ts";

function request(ip, options = {}) {
  return new Request("https://atlas.example/api/research", {
    method: "POST",
    body: "{}",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "guard-test",
      "X-Forwarded-For": ip,
      ...options.headers,
    },
  });
}

test("AI request guard enforces media type, same origin and declared body size", async () => {
  const media = admitAiRequest(new Request("https://atlas.example/api/research", { method: "POST", body: "x", headers: { "Content-Type": "text/plain" } }), { cost: 1, maxBodyBytes: 8 });
  assert.equal(media.ok, false);
  assert.equal(media.response.status, 415);

  const origin = admitAiRequest(request("guard-origin", { headers: { Origin: "https://attacker.example" } }), { cost: 1, maxBodyBytes: 8 });
  assert.equal(origin.ok, false);
  assert.equal(origin.response.status, 403);

  const oversized = admitAiRequest(request("guard-size", { headers: { "Content-Length": "99" } }), { cost: 1, maxBodyBytes: 8 });
  assert.equal(oversized.ok, false);
  assert.equal(oversized.response.status, 413);
});

test("AI request guard rate limits weighted requests per client", async (t) => {
  const previous = process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE;
  process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE = "3";
  t.after(() => {
    if (previous === undefined) delete process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE;
    else process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE = previous;
  });

  const first = admitAiRequest(request("guard-rate-a"), { cost: 2, maxBodyBytes: 8 });
  assert.equal(first.ok, true);
  if (first.ok) first.release();
  const second = admitAiRequest(request("guard-rate-a"), { cost: 2, maxBodyBytes: 8 });
  assert.equal(second.ok, false);
  assert.equal(second.response.status, 429);
  assert.ok(Number(second.response.headers.get("retry-after")) >= 1);

  const otherClient = admitAiRequest(request("guard-rate-b"), { cost: 2, maxBodyBytes: 8 });
  assert.equal(otherClient.ok, true);
  if (otherClient.ok) otherClient.release();
});

test("AI request guard caps concurrent provider work and releases capacity", async (t) => {
  const previous = process.env.AI_MAX_CONCURRENT_REQUESTS;
  process.env.AI_MAX_CONCURRENT_REQUESTS = "1";
  t.after(() => {
    if (previous === undefined) delete process.env.AI_MAX_CONCURRENT_REQUESTS;
    else process.env.AI_MAX_CONCURRENT_REQUESTS = previous;
  });

  const first = admitAiRequest(request("guard-concurrency-a"), { cost: 1, maxBodyBytes: 8 });
  assert.equal(first.ok, true);
  const blocked = admitAiRequest(request("guard-concurrency-b"), { cost: 1, maxBodyBytes: 8 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.response.status, 503);
  if (first.ok) first.release();

  const afterRelease = admitAiRequest(request("guard-concurrency-c"), { cost: 1, maxBodyBytes: 8 });
  assert.equal(afterRelease.ok, true);
  if (afterRelease.ok) afterRelease.release();
});
