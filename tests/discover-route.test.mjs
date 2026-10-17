import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

let routeSource = await readFile(new URL("../src/app/api/discover/route.ts", import.meta.url), "utf8");
for (const [name, target] of [
  ["openai", import.meta.resolve("openai")],
  ["next/server", import.meta.resolve("next/server.js")],
  ["@/lib/api-guard", new URL("../src/lib/api-guard.ts", import.meta.url).href],
  ["@/lib/discovery-schema", new URL("../src/lib/discovery-schema.ts", import.meta.url).href],
  ["@/lib/read-json", new URL("../src/lib/read-json.ts", import.meta.url).href],
]) routeSource = routeSource.replaceAll('"' + name + '"', JSON.stringify(target));
const compiled = ts.transpileModule(routeSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { POST } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

const requestBody = {
  question: "How could AI change the job market?",
  graph: {
    title: "AI and work",
    summary: "A compact map",
    nodes: [
      { id: "question", label: "How will AI reshape work?", type: "question", summary: "Central question" },
      { id: "skills", label: "Skill transitions", type: "concept", summary: "Skills change" },
      { id: "governance", label: "Governance", type: "debate", summary: "Rules shape outcomes" },
      { id: "productivity", label: "Productivity", type: "concept", summary: "Output changes" },
    ],
    edges: [{ id: "edge-1", source: "question", target: "skills", relationship: "raises" }],
  },
};
const request = (body = requestBody) => new Request("http://localhost/api/discover", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

test("discover route researches bounded, source-valid non-edges", async (t) => {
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
      if (mode === "search-error") return json({ detail: "private provider detail" }, 500);
      return json({ results: [{ title: "Actual discovery source", url: "https://example.org/actual-discovery", content: "Evidence about training policy and labor institutions. ".repeat(30) }] });
    }
    const system = body.messages[0].content;
    if (system.includes("nominate at most 3")) {
      const pairs = mode === "invalid-candidate"
        ? [{ sourceNodeId: "skills", targetNodeId: "missing", researchAngle: "Invalid" }]
        : [{ sourceNodeId: "skills", targetNodeId: "governance", researchAngle: "How training policy shapes access" }];
      const candidateContent = mode === "format-drift"
        ? `\`\`\`json\n${JSON.stringify({ pairs: [{ ...pairs[0], researchAngle: "A research angle. ".repeat(30), extra: "ignored" }], commentary: "ignored" })}\n\`\`\``
        : JSON.stringify({ pairs });
      return json({ choices: [{ finish_reason: "stop", message: { content: candidateContent } }] });
    }
    const context = JSON.parse(body.messages[1].content);
    const sourceId = context.retrievedSources[0].id;
    const suggestion = {
      sourceNodeId: "skills",
      targetNodeId: "governance",
      relationshipLabel: "shapes access to",
      explanation: "Training policy influences who can move into new work.",
      insight: "Technology outcomes depend on institutions.",
      supportingSourceIds: [sourceId],
      evidenceStatus: "supported",
      limitations: "Effects vary by labor market.",
    };
    if (mode === "invalid-endpoint") suggestion.targetNodeId = "missing";
    if (mode === "duplicate-edge") {
      suggestion.sourceNodeId = "question";
      suggestion.targetNodeId = "skills";
    }
    if (mode === "bad-citation") suggestion.supportingSourceIds = ["fabricated"];
    const content = mode === "malformed" ? "bad json" : JSON.stringify({ suggestions: mode === "insufficient" ? [] : [suggestion] });
    return json({ choices: [{ finish_reason: "stop", message: { content } }] });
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

  await t.test("success uses two bounded model calls and real Tavily URLs", async () => {
    mode = "success";
    calls = [];
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
    assert.equal(payload.data.suggestions.length, 1);
    assert.equal(payload.data.sources[0].url, "https://example.org/actual-discovery");
    assert.equal(calls[0].body.max_tokens, 800);
    assert.equal(calls[1].body.max_results, 6);
    assert.equal(calls[1].body.search_depth, "advanced");
    assert.equal(calls[2].body.max_tokens, 2200);
    assert.equal(response.headers.get("cache-control"), "no-store");
  });

  await t.test("insufficient evidence returns no connection instead of inventing one", async () => {
    mode = "insufficient";
    calls = [];
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.suggestions.length, 0);
    assert.match(payload.data.notice, /No sufficiently meaningful/i);
  });

  await t.test("harmless candidate formatting drift is normalized", async () => {
    mode = "format-drift";
    calls = [];
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.suggestions.length, 1);
  });

  for (const scenario of ["invalid-endpoint", "duplicate-edge", "bad-citation", "malformed", "search-error"]) {
    await t.test(`${scenario} is rejected safely`, async () => {
      mode = scenario;
      calls = [];
      const response = await POST(request());
      const payload = await response.json();
      assert.equal(response.status >= 400, true);
      assert.equal(JSON.stringify(payload).includes("unit-test-only"), false);
    });
  }

  await t.test("invalid candidate IDs never reach the evaluation model", async () => {
    mode = "invalid-candidate";
    calls = [];
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(response.status, 502);
    assert.equal(payload.ok, false);
    const evaluated = JSON.parse(calls[2].body.messages[1].content).candidatePairs;
    assert.equal(evaluated.some((pair) => pair.sourceNodeId === "missing" || pair.targetNodeId === "missing"), false);
  });
});
