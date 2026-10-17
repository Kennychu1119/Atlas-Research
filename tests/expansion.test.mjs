import { test } from "node:test";
import assert from "node:assert/strict";
import { ExpansionRequestSchema, ExpansionResultSchema, parseExpansionModelOutput } from "../src/lib/research-schema.ts";
import { conceptsAreSimilar, mergeExpansionIntoTopic, mergeResearchExpansion, reconcileExpansion, topicToResearchGraph } from "../src/lib/graph-expansion.ts";

const source = { id: "exp-test-source-1", title: "Expansion source", url: "https://example.org/branch", domain: "example.org", snippet: "A retrieved test excerpt." };

function initialGraph() {
  return {
    title: "Why does this happen?", summary: "Existing graph summary.",
    nodes: [
      { id: "q", label: "Why does this happen?", type: "question", summary: "Central question", explanation: "Question detail", evidenceStatus: "synthesis", sourceIds: [] },
      { id: "c", label: "Machine learning", type: "concept", summary: "Existing concept", explanation: "Concept detail", evidenceStatus: "synthesis", sourceIds: [] },
      { id: "d", label: "Open debate", type: "debate", summary: "Existing debate", explanation: "Debate detail", evidenceStatus: "unverified", sourceIds: [] },
    ],
    edges: [
      { id: "base-1", source: "q", target: "c", relationship: "includes" },
      { id: "base-2", source: "q", target: "d", relationship: "raises" },
    ],
    sources: [{ id: "base-source", title: "Base", url: "https://example.org/base", domain: "example.org", snippet: "Base excerpt" }],
  };
}

function requestFor(graph = initialGraph()) {
  return {
    question: "Why does this happen?",
    selectedNode: graph.nodes[1],
    graph: {
      title: graph.title,
      summary: graph.summary,
      nodes: graph.nodes.map(({ id, label, type, summary }) => ({ id, label, type, summary })),
      edges: graph.edges,
    },
  };
}

function modelExpansion() {
  return {
    nodes: [
      { id: "new-a", label: "Training data", type: "concept", summary: "Data matters", explanation: "Data changes outcomes.", evidenceStatus: "retrieved", sourceIds: [source.id] },
      { id: "new-b", label: "Evaluation evidence", type: "evidence", summary: "Tests measure outcomes", explanation: "The source reports an evaluation.", evidenceStatus: "retrieved", sourceIds: [source.id] },
      { id: "new-c", label: "Unresolved trade-offs", type: "debate", summary: "Trade-offs remain", explanation: "This is a synthesis of competing considerations.", evidenceStatus: "synthesis", sourceIds: [] },
    ],
    edges: [
      { id: "new-edge-a", source: "c", target: "new-a", relationship: "depends on" },
      { id: "new-edge-b", source: "new-a", target: "new-b", relationship: "evaluated by" },
      { id: "new-edge-c", source: "new-a", target: "new-c", relationship: "creates" },
    ],
  };
}

test("expansion request and model output enforce graph, endpoint and citation integrity", () => {
  const request = ExpansionRequestSchema.parse(requestFor());
  const parsed = parseExpansionModelOutput(JSON.stringify(modelExpansion()), [source], request);
  assert.equal(ExpansionResultSchema.safeParse(parsed).success, true);
  for (const mutate of [
    (value) => { value.nodes[0].sourceIds = ["fabricated"]; },
    (value) => { value.edges[0].source = "missing"; },
    (value) => { value.edges = value.edges.map((edge) => ({ ...edge, source: "new-a" })); },
  ]) {
    const value = structuredClone(modelExpansion());
    mutate(value);
    assert.throws(() => parseExpansionModelOutput(JSON.stringify(value), [source], request));
  }
  assert.throws(() => parseExpansionModelOutput("not json", [source], request));
});

test("semantic duplicates reuse existing concepts and repeated branches add nothing identical", () => {
  const graph = initialGraph();
  const duplicate = modelExpansion();
  duplicate.nodes[0].label = "machine-learning";
  assert.equal(conceptsAreSimilar("Machine learning", "machine-learning"), true);
  const reconciled = reconcileExpansion(graph.nodes, graph.edges, { ...duplicate, sources: [source] });
  assert.equal(reconciled.nodes.some((node) => node.id === "new-a"), false);
  assert.equal(reconciled.edges.some((edge) => edge.target === "c" || edge.source === "c"), true);

  const first = mergeResearchExpansion(graph, { ...modelExpansion(), sources: [source] });
  const second = mergeResearchExpansion(first.graph, { ...modelExpansion(), sources: [source] });
  assert.equal(first.addedNodeIds.length, 3);
  assert.equal(second.addedNodeIds.length, 0);
  assert.equal(second.addedEdgeIds.length, 0);
  assert.equal(second.graph.nodes.length, first.graph.nodes.length);
});

test("topic merge preserves existing positions and places new cards without collisions", () => {
  const graph = initialGraph();
  const expansion = { ...modelExpansion(), sources: [source] };
  const merged = mergeResearchExpansion(graph, expansion);
  const existingNodes = graph.nodes.map((node, index) => ({
    id: node.id, type: "knowledge", position: { x: index === 1 ? 940 : index * 280, y: index * 190 },
    data: { title: node.label, summary: node.summary, kind: node.type, readingTime: "Live research" },
  }));
  const topic = { id: "research", title: graph.title, eyebrow: "Live", description: graph.summary, accent: "#fff", isResearch: true, sources: graph.sources, nodes: existingNodes, edges: [] };
  const converted = topicToResearchGraph(topic);
  assert.equal(converted.nodes.length, existingNodes.length);
  assert.equal(converted.nodes[1].label, "Machine learning");
  const next = mergeExpansionIntoTopic(topic, merged.graph, merged.addedNodeIds, merged.addedEdgeIds, "c", existingNodes, []);
  assert.deepEqual(next.nodes.slice(0, existingNodes.length).map((node) => node.position), existingNodes.map((node) => node.position));
  assert.equal(next.nodes.length, existingNodes.length + 3);
  for (let i = 0; i < next.nodes.length; i++) for (let j = i + 1; j < next.nodes.length; j++) {
    const a = next.nodes[i].position, b = next.nodes[j].position;
    assert.ok(Math.abs(a.x - b.x) >= 262 || Math.abs(a.y - b.y) >= 190, `nodes ${i} and ${j} overlap`);
  }
});
