import assert from "node:assert/strict";
import test from "node:test";
import { dismissDiscoverySuggestion, DiscoveryRequestSchema, parseCandidateModelOutput, validateDiscoveryModelOutput } from "../src/lib/discovery-schema.ts";
import { cloneSnapshot, createDiscoveryEdge, createDiscoveryPreviewEdge, hasConnectionBetween } from "../src/lib/graph-editing.ts";

const request = {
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
const sources = [{ id: "disc-source-1", title: "Actual source", url: "https://example.org/source", domain: "example.org", snippet: "Evidence excerpt" }];
const candidates = [{ sourceNodeId: "skills", targetNodeId: "governance" }];

function output(overrides = {}) {
  return JSON.stringify({ suggestions: [{
    sourceNodeId: "skills",
    targetNodeId: "governance",
    relationshipLabel: "shapes access to",
    explanation: "Training policy changes who can move into new work.",
    insight: "Technology outcomes depend on institutions, not only capability.",
    supportingSourceIds: ["disc-source-1"],
    evidenceStatus: "supported",
    limitations: "The effect varies by labor market.",
    ...overrides,
  }] });
}

test("discovery validation preserves real sources and rejects invalid or duplicate endpoints", () => {
  const valid = validateDiscoveryModelOutput(output(), sources, request, candidates);
  assert.equal(valid.suggestions.length, 1);
  assert.equal(valid.sources[0].url, "https://example.org/source");
  assert.throws(() => validateDiscoveryModelOutput(output({ targetNodeId: "missing" }), sources, request, candidates));
  assert.throws(() => validateDiscoveryModelOutput(output({ sourceNodeId: "question", targetNodeId: "skills" }), sources, request, [{ sourceNodeId: "question", targetNodeId: "skills" }]));
  assert.throws(() => validateDiscoveryModelOutput(output({ supportingSourceIds: ["fabricated"] }), sources, request, candidates));
});

test("weak evidence can be returned only as an explicit hypothesis", () => {
  const result = validateDiscoveryModelOutput(output({ evidenceStatus: "hypothesis", supportingSourceIds: [] }), sources, request, candidates);
  assert.equal(result.suggestions[0].evidenceStatus, "hypothesis");
  assert.equal(result.sources.length, 0);
  assert.throws(() => validateDiscoveryModelOutput(output({ evidenceStatus: "supported", supportingSourceIds: [] }), sources, request, candidates));
});

test("focused discovery rejects a pair that already has an edge", () => {
  assert.equal(DiscoveryRequestSchema.safeParse({ ...request, focus: { sourceNodeId: "question", targetNodeId: "skills" } }).success, false);
  assert.equal(DiscoveryRequestSchema.safeParse({ ...request, focus: { sourceNodeId: "skills", targetNodeId: "governance" } }).success, true);
});

test("discovery accepts concise Chinese questions", () => {
  assert.equal(DiscoveryRequestSchema.safeParse({ ...request, question: "1加1等于几" }).success, true);
  assert.equal(DiscoveryRequestSchema.safeParse({ ...request, question: "?" }).success, false);
});

test("candidate parsing keeps valid pairs despite harmless model formatting drift", () => {
  const longAngle = "A detailed research angle. ".repeat(30);
  const content = `\`\`\`json\n${JSON.stringify({
    pairs: [
      { sourceNodeId: "missing", targetNodeId: "skills", researchAngle: "Invalid endpoint" },
      { sourceNodeId: "skills", targetNodeId: "governance", researchAngle: longAngle, extraReasoning: "ignored" },
    ],
    commentary: "ignored",
  })}\n\`\`\``;
  const pairs = parseCandidateModelOutput(content, request);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].sourceNodeId, "skills");
  assert.equal(pairs[0].targetNodeId, "governance");
  assert.equal(pairs[0].researchAngle.length, 240);
});

test("invalid candidate IDs are rejected and replaced only with valid unconnected pairs", () => {
  const pairs = parseCandidateModelOutput(JSON.stringify({ pairs: [{ sourceNodeId: "missing", targetNodeId: "also-missing", researchAngle: "Invalid" }] }), request);
  const nodeIds = new Set(request.graph.nodes.map((node) => node.id));
  assert.equal(pairs.length > 0, true);
  assert.equal(pairs.every((pair) => nodeIds.has(pair.sourceNodeId) && nodeIds.has(pair.targetNodeId)), true);
  assert.equal(pairs.some((pair) => pair.sourceNodeId === "question" && pair.targetNodeId === "skills"), false);
});

test("dismissing a suggestion removes only the suggestion and never changes graph data", () => {
  const result = validateDiscoveryModelOutput(output(), sources, request, candidates);
  const dismissed = dismissDiscoverySuggestion(result, result.suggestions[0].id);
  assert.equal(dismissed.suggestions.length, 0);
  assert.match(dismissed.notice, /not changed/i);
  assert.equal(request.graph.edges.length, 1);
});

test("preview is temporary; accepting preserves positions and can be undone from the prior snapshot", () => {
  const suggestion = validateDiscoveryModelOutput(output(), sources, request, candidates).suggestions[0];
  const original = {
    nodes: request.graph.nodes.map((node, index) => ({ id: node.id, type: "knowledge", position: { x: index * 100, y: index * 20 }, data: { title: node.label, summary: node.summary, kind: node.type, readingTime: "" } })),
    edges: request.graph.edges.map((edge) => ({ id: edge.id, source: edge.source, target: edge.target, label: edge.relationship })),
  };
  const preview = createDiscoveryPreviewEdge(suggestion);
  assert.equal(preview.data.isPreview, true);
  assert.equal(original.edges.length, 1, "preview must not mutate permanent graph state");

  const undoSnapshot = cloneSnapshot(original);
  const acceptedEdge = createDiscoveryEdge(suggestion, original.edges.length, "accepted-1");
  const accepted = { nodes: original.nodes, edges: [...original.edges, acceptedEdge] };
  assert.equal(hasConnectionBetween(accepted.edges, "skills", "governance"), true);
  assert.deepEqual(accepted.nodes.map((node) => node.position), original.nodes.map((node) => node.position));
  assert.equal(undoSnapshot.edges.length, 1, "restoring the prior snapshot removes the accepted edge");
});
