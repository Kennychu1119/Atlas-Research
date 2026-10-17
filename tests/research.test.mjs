import { test } from "node:test";
import assert from "node:assert/strict";
import { ResearchRequestSchema, ResearchGraphSchema, parseModelOutput } from "../src/lib/research-schema.ts";
import { readLimitedJson } from "../src/lib/read-json.ts";

const source = { id: "s1", title: "Test source", url: "https://example.org/paper", domain: "example.org", snippet: "A test-only excerpt." };
function model() {
  return {
    title: "Test question", summary: "A test-only summary.",
    nodes: [
      { id: "q", label: "Question?", type: "question", summary: "Summary", explanation: "Explanation", evidenceStatus: "synthesis", sourceIds: [] },
      { id: "c", label: "Concept", type: "concept", summary: "Summary", explanation: "Explanation", evidenceStatus: "retrieved", sourceIds: ["s1"] },
      { id: "e", label: "Evidence", type: "evidence", summary: "Summary", explanation: "Explanation", evidenceStatus: "retrieved", sourceIds: ["s1"] },
    ],
    edges: [{ id: "e1", source: "q", target: "c", relationship: "explores" }, { id: "e2", source: "c", target: "e", relationship: "supported by" }],
  };
}

test("valid graph preserves actual retrieved sources", () => {
  const graph = parseModelOutput(JSON.stringify(model()), [source]);
  assert.deepEqual(graph.sources, [source]);
  assert.equal(ResearchGraphSchema.safeParse(graph).success, true);
});
test("question validation rejects empty, non-string, oversized and meaningless input", () => {
  for (const question of ["", " ", 123, "a".repeat(501), "????????"]) {
    assert.equal(ResearchRequestSchema.safeParse({ question }).success, false);
  }
  assert.equal(ResearchRequestSchema.parse({ question: "  Why do people dream?  " }).question, "Why do people dream?");
  assert.equal(ResearchRequestSchema.safeParse({ question: "人类为什么会做梦呢？" }).success, true);
  assert.equal(ResearchRequestSchema.safeParse({ question: "AI是什么" }).success, true);
});
test("invalid edge endpoints rejected", () => {
  const data = model();
  data.edges[0].target = "missing";
  assert.throws(() => parseModelOutput(JSON.stringify(data), [source]));
});
test("unknown source IDs rejected", () => {
  const data = model();
  data.nodes[1].sourceIds = ["invented"];
  assert.throws(() => parseModelOutput(JSON.stringify(data), [source]));
});
test("malformed, fenced and incomplete model JSON rejected", () => {
  for (const content of ["not JSON", "```json\n{}\n```", '{"nodes":', "{}", "null"]) {
    assert.throws(() => parseModelOutput(content, [source]));
  }
});
test("model cannot supply its own source records", () => {
  assert.throws(() => parseModelOutput(JSON.stringify({ ...model(), sources: [source] }), [source]));
});
test("duplicate IDs, self edges, disconnected graph and multiple questions rejected", () => {
  for (const mutate of [
    (d) => { d.nodes[1].id = "q"; },
    (d) => { d.edges[1].id = "e1"; },
    (d) => { d.edges[1].target = "c"; },
    (d) => { d.edges[1].target = "q"; },
    (d) => { d.nodes[1].type = "question"; },
  ]) {
    const data = model();
    mutate(data);
    assert.throws(() => parseModelOutput(JSON.stringify(data), [source]));
  }
});
test("evidence and retrieved claims require citations; unverified nodes cannot cite", () => {
  for (const mutate of [
    (d) => { d.nodes[2].sourceIds = []; },
    (d) => { d.nodes[1].sourceIds = []; },
    (d) => { d.nodes[1].evidenceStatus = "unverified"; },
    (d) => { d.nodes[2].evidenceStatus = "synthesis"; },
  ]) {
    const data = model();
    mutate(data);
    assert.throws(() => parseModelOutput(JSON.stringify(data), [source]));
  }
});
test("unsafe source URLs and excessive graph size rejected", () => {
  assert.throws(() => parseModelOutput(JSON.stringify(model()), [{ ...source, url: "javascript:alert(1)" }]));
  const data = model();
  data.nodes = Array.from({ length: 9 }, (_, index) => ({ ...data.nodes[1], id: "n" + index }));
  assert.throws(() => parseModelOutput(JSON.stringify(data), [source]));
});
test("request reader bounds streamed bytes and rejects malformed JSON", async () => {
  assert.deepEqual(await readLimitedJson(new Response('{"ok":true}').body, 20), { ok: true });
  await assert.rejects(readLimitedJson(new Response("x".repeat(100)).body, 20));
  await assert.rejects(readLimitedJson(new Response("{").body, 20));
});
