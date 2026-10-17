import assert from "node:assert/strict";
import test from "node:test";
import { canConnect, createManualEdge, createManualNode, duplicateNode, removeNode, updateNodeContent } from "../src/lib/graph-editing.ts";
import { topicToResearchGraph } from "../src/lib/graph-expansion.ts";
import { validatePersistedTopic } from "../src/lib/graph-persistence.ts";

test("manual nodes are stable, editable and duplicated without inherited citations", () => {
  const source = createManualNode("concept", { x: 12, y: 34 }, "manual-one");
  const edited = updateNodeContent({ ...source, data: { ...source.data, origin: "ai", sourceIds: ["source-1"] } }, {
    title: "Edited title",
    summary: "Edited summary",
    explanation: "My interpretation",
    kind: "note",
  });
  assert.equal(edited.id, source.id);
  assert.deepEqual(edited.position, source.position);
  assert.equal(edited.data.userEdited, true);
  assert.deepEqual(edited.data.sourceIds, ["source-1"]);

  const copy = duplicateNode(edited, "manual-copy");
  assert.equal(copy.data.origin, "user");
  assert.deepEqual(copy.data.sourceIds, []);
  assert.deepEqual(copy.position, { x: 48, y: 70 });
});

test("connections reject self-links and exact duplicates; deleting a node removes incident edges", () => {
  const first = createManualNode("concept", { x: 0, y: 0 }, "first");
  const second = createManualNode("note", { x: 300, y: 0 }, "second");
  const edge = createManualEdge(first.id, second.id, 0, "edge-one");
  assert.equal(canConnect([], first.id, first.id), false);
  assert.equal(canConnect([edge], first.id, second.id), false);
  assert.equal(canConnect([edge], second.id, first.id), true);
  const remaining = removeNode({ nodes: [first, second], edges: [edge] }, first.id);
  assert.deepEqual(remaining.nodes.map((node) => node.id), ["second"]);
  assert.equal(remaining.edges.length, 0);
});

test("user edits keep original citations in the UI but do not send them as support to AI expansion", () => {
  const node = updateNodeContent({
    ...createManualNode("concept", { x: 0, y: 0 }, "ai-node"),
    data: {
      ...createManualNode("concept", { x: 0, y: 0 }, "ai-node").data,
      origin: "ai",
      evidenceStatus: "retrieved",
      sourceIds: ["source-1"],
    },
  }, { title: "Changed", summary: "Changed claim", explanation: "Changed detail", kind: "concept" });
  const topic = {
    id: "research-test",
    title: "Test",
    eyebrow: "Research",
    description: "Test map",
    accent: "#fff",
    isResearch: true,
    sources: [{ id: "source-1", title: "Source", url: "https://example.com", domain: "example.com", snippet: "Snippet" }],
    nodes: [node],
    edges: [],
  };
  const graph = topicToResearchGraph(topic);
  assert.equal(graph.nodes[0].evidenceStatus, "unverified");
  assert.deepEqual(graph.nodes[0].sourceIds, []);
  assert.deepEqual(node.data.sourceIds, ["source-1"]);
});

test("persisted graph validation rejects invalid endpoints and restores valid node metadata", () => {
  const base = {
    id: "economic-growth",
    title: "Economic growth",
    eyebrow: "Systems",
    description: "Description",
    accent: "#72e1c2",
    nodes: [{ id: "one", position: { x: 1, y: 2 }, data: { title: "One", summary: "Summary", kind: "note", readingTime: "Personal note", origin: "user" } }],
    edges: [],
  };
  const restored = validatePersistedTopic(base);
  assert.ok(restored);
  assert.equal(restored.nodes[0].data.kind, "note");
  assert.equal(restored.nodes[0].position.x, 1);
  assert.equal(validatePersistedTopic({ ...base, edges: [{ id: "bad", source: "one", target: "missing" }] }), null);
});
