import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

let routeSource = await readFile(new URL("../src/app/api/expand/route.ts", import.meta.url), "utf8");
for (const [name, target] of [
  ["openai", import.meta.resolve("openai")],
  ["next/server", import.meta.resolve("next/server.js")],
  ["@/lib/api-guard", new URL("../src/lib/api-guard.ts", import.meta.url).href],
  ["@/lib/graph-expansion", new URL("../src/lib/graph-expansion.ts", import.meta.url).href],
  ["@/lib/research-schema", new URL("../src/lib/research-schema.ts", import.meta.url).href],
  ["@/lib/read-json", new URL("../src/lib/read-json.ts", import.meta.url).href],
]) routeSource = routeSource.replaceAll('"' + name + '"', JSON.stringify(target));
const compiled = ts.transpileModule(routeSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { POST } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

const requestBody = {
  question: "How could AI change the job market?",
  selectedNode: { id: "work", label: "Job transformation", type: "concept", summary: "Jobs may change", explanation: "Tasks and roles may change.", evidenceStatus: "synthesis", sourceIds: [] },
  graph: {
    title: "AI and work", summary: "Existing map",
    nodes: [
      { id: "q", label: "How could AI change work?", type: "question", summary: "Question" },
      { id: "work", label: "Job transformation", type: "concept", summary: "Jobs may change" },
      { id: "debate", label: "Distribution", type: "debate", summary: "Effects may vary" },
    ],
    edges: [{ id: "e1", source: "q", target: "work", relationship: "examines" }, { id: "e2", source: "q", target: "debate", relationship: "raises" }],
  },
};

const request = (body = requestBody) => new Request("http://localhost/api/expand", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

test("expand route adds a bounded, source-valid branch with mocked providers", async (t) => {
  const envNames = ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "DEEPSEEK_MODEL", "TAVILY_API_KEY", "AI_RATE_LIMIT_UNITS_PER_MINUTE"];
  const originalEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    for (const name of envNames) {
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
      if (mode === "search-error") return json({ detail: "private provider error" }, 500);
      return json({ results: [{ title: "Actual expansion source", url: "https://example.org/actual-expansion", content: "Evidence excerpt ".repeat(80) }] });
    }
    const context = JSON.parse(body.messages[2].content);
    const sourceId = context.retrievedSources[0].id;
    const model = {
      nodes: [
        { id: "skill-change", label: "Skill change", type: "concept", summary: "Skills change", explanation: "Skills can change.", evidenceStatus: "retrieved", sourceIds: [sourceId] },
        { id: "study", label: "Labor study", type: "evidence", summary: "Study evidence", explanation: "A study provides evidence.", evidenceStatus: "retrieved", sourceIds: [sourceId] },
        { id: "transition", label: "Transition debate", type: "debate", summary: "Transitions vary", explanation: "The transition is debated.", evidenceStatus: "synthesis", sourceIds: [] },
      ],
      edges: [
        { id: "x1", source: "work", target: "skill-change", relationship: "changes" },
        { id: "x2", source: "skill-change", target: "study", relationship: "supported by" },
        { id: "x3", source: "skill-change", target: "transition", relationship: "raises" },
      ],
    };
    if (mode === "bad-citation") model.nodes[0].sourceIds = ["fabricated"];
    if (mode === "bad-endpoint") model.edges[0].source = "missing";
    return json({ choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: mode === "malformed" ? "bad json" : JSON.stringify(model) } }] });
  };

  for (const name of envNames) delete process.env[name];
  process.env.AI_RATE_LIMIT_UNITS_PER_MINUTE = "120";
  const missing = await POST(request());
  assert.equal(missing.status, 503);
  assert.equal(calls.length, 0);
  process.env.DEEPSEEK_API_KEY = "unit-test-only";
  process.env.DEEPSEEK_BASE_URL = "https://api.deepseek.com";
  process.env.DEEPSEEK_MODEL = "deepseek-test";
  process.env.TAVILY_API_KEY = "unit-test-only";

  await t.test("successful expansion keeps real URLs and cost bounds", async () => {
    calls = [];
    mode = "success";
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
    assert.equal(payload.data.nodes.length, 3);
    assert.equal(payload.data.sources[0].url, "https://example.org/actual-expansion");
    assert.equal(payload.data.sources[0].snippet.length, 600);
    assert.equal(calls[0].body.max_results, 4);
    assert.equal(calls[1].body.max_tokens, 2500);
    assert.equal(response.headers.get("cache-control"), "no-store");
  });

  for (const scenario of ["bad-citation", "bad-endpoint", "malformed"]) {
    await t.test(`${scenario} is rejected without leaking provider details`, async () => {
      calls = [];
      mode = scenario;
      const response = await POST(request());
      const payload = await response.json();
      assert.equal(response.status, 502);
      assert.equal(payload.error.code, "MODEL_OUTPUT_INVALID");
      assert.equal(JSON.stringify(payload).includes("unit-test-only"), false);
    });
  }
});
