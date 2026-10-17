import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Load the actual route with TypeScript's existing compiler, resolving its aliases.
// Network access is replaced below; no real credentials or provider requests are used.
let source = await readFile(new URL("../src/app/api/research/route.ts", import.meta.url), "utf8");
for (const [name, target] of [
  ["openai", import.meta.resolve("openai")],
  ["next/server", import.meta.resolve("next/server.js")],
  ["@/lib/api-guard", new URL("../src/lib/api-guard.ts", import.meta.url).href],
  ["@/lib/research-schema", new URL("../src/lib/research-schema.ts", import.meta.url).href],
  ["@/lib/read-json", new URL("../src/lib/read-json.ts", import.meta.url).href],
]) {
  source = source.replaceAll('"' + name + '"', JSON.stringify(target));
}
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { POST } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

function graph() {
  return {
    title: "Mock research", summary: "Only used by automated tests.",
    nodes: [
      { id: "q", label: "Why?", type: "question", summary: "Question", explanation: "Question detail", evidenceStatus: "synthesis", sourceIds: [] },
      { id: "c", label: "Concept", type: "concept", summary: "Concept", explanation: "Concept detail", evidenceStatus: "retrieved", sourceIds: ["source-1"] },
      { id: "e", label: "Evidence", type: "evidence", summary: "Evidence", explanation: "Evidence detail", evidenceStatus: "retrieved", sourceIds: ["source-1"] },
    ],
    edges: [{ id: "a", source: "q", target: "c", relationship: "explores" }, { id: "b", source: "c", target: "e", relationship: "supported by" }],
  };
}
const question = "Why do humans dream?";
const request = (body = { question }) => new Request("http://localhost/api/research", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

test("research route with mocked providers", async (t) => {
  const names = ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "DEEPSEEK_MODEL", "TAVILY_API_KEY", "AI_RATE_LIMIT_UNITS_PER_MINUTE"];
  const originalEnv = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    for (const name of names) {
      if (originalEnv[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnv[name];
    }
  });
  let calls = [];
  let mode = "success";
  globalThis.fetch = async (url, options) => {
    const endpoint = String(url);
    const body = JSON.parse(options.body);
    calls.push({ endpoint, body });
    if (endpoint === "https://api.tavily.com/search") {
      if (mode === "search-error") return json({ detail: "secret upstream error" }, 401);
      if (mode === "timeout") throw new DOMException("Test timeout", "TimeoutError");
      if (mode === "empty") return json({ results: [] });
      return json({ results: [{ title: "Mock paper", url: "https://example.org/actual-url", content: "Mock excerpt ".repeat(100) }] });
    }
    assert.equal(endpoint, "https://api.deepseek.com/chat/completions");
    if (mode === "model-error") return json({ error: { message: "secret upstream error" } }, 500);
    const data = graph();
    if (mode === "bad-citation") data.nodes[1].sourceIds = ["fake"];
    return json({ choices: [{ index: 0, finish_reason: mode === "truncated" ? "length" : "stop", message: { role: "assistant", content: mode === "malformed" ? "bad JSON" : JSON.stringify(data) } }] });
  };
  for (const name of names) delete process.env[name];
  process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE = "120";

  await t.test("invalid questions fail before provider calls", async () => {
    const response = await POST(request({ question: "" }));
    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
  await t.test("missing configuration fails without network or secret exposure", async () => {
    const response = await POST(request());
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "CONFIGURATION");
    assert.equal(calls.length, 0);
  });
  process.env.DEEPSEEK_API_KEY = "unit-test-only";
  process.env.TAVILY_API_KEY = "unit-test-only";
  process.env.DEEPSEEK_BASE_URL = "https://api.deepseek.com";
  process.env.DEEPSEEK_MODEL = "deepseek-v4-flash";

  await t.test("success preserves Tavily URLs and bounds search/model payload", async () => {
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
    assert.equal(payload.data.sources[0].url, "https://example.org/actual-url");
    assert.equal(payload.data.sources[0].snippet.length, 700);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].body.max_results, 5);
    assert.equal(calls[1].body.max_tokens, 3500);
    assert.equal(calls[1].body.reasoning_effort, "none");
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
  for (const [scenario, code, count] of [
    ["search-error", "SEARCH_FAILED", 1], ["empty", "SEARCH_FAILED", 1], ["timeout", "TIMEOUT", 1],
    ["model-error", "MODEL_FAILED", 2], ["bad-citation", "MODEL_OUTPUT_INVALID", 2],
    ["malformed", "MODEL_OUTPUT_INVALID", 2], ["truncated", "MODEL_OUTPUT_INVALID", 2],
  ]) {
    await t.test(scenario + " returns a safe predictable error without automatic retries", async () => {
      calls = [];
      mode = scenario;
      const response = await POST(request());
      const payload = await response.json();
      assert.equal(payload.ok, false);
      assert.equal(payload.error.code, code);
      assert.equal(calls.length, count);
      assert.equal(JSON.stringify(payload).includes("secret upstream error"), false);
      assert.equal(JSON.stringify(payload).includes("unit-test-only"), false);
    });
  }
});
