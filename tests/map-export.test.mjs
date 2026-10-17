import assert from "node:assert/strict";
import test from "node:test";
import { getTopic } from "../src/data/topics.ts";
import { calculatePngExportLayout, createMapExportDocument, MapExportDocumentSchema, sanitizeExportFilename } from "../src/lib/map-export.ts";

function exportTopic() {
  const source = { id: "source-1", title: "Research source", url: "https://example.com/research", domain: "example.com", snippet: "A relevant excerpt." };
  const topic = getTopic("economic-growth");
  return {
    ...topic,
    isResearch: true,
    sources: [source],
    nodes: [
      ...topic.nodes.map((node, index) => index === 0 ? { ...node, data: { ...node.data, origin: "ai", selected: true, explanation: "Detailed source-backed explanation.", evidenceStatus: "retrieved", sourceIds: [source.id] } } : node),
      { id: "personal-note", type: "knowledge", position: { x: 902.5, y: 511.25 }, data: { title: "My note", summary: "User-authored context", explanation: "A personal interpretation.", kind: "note", readingTime: "Personal note", origin: "user", userEdited: true, selected: false } },
    ],
  };
}

test("JSON export preserves graph content, positions, sources and authorship without transient UI state", () => {
  const document = createMapExportDocument(exportTopic(), "Why do economies grow?", "Economic growth", "en", "2026-10-17T08:00:00.000Z");
  assert.equal(MapExportDocumentSchema.safeParse(document).success, true);
  assert.equal(document.schemaVersion, 1);
  assert.equal(document.atlas.originalQuestion, "Why do economies grow?");
  assert.equal(document.nodes.at(-1).position.x, 902.5);
  assert.equal(document.nodes.at(-1).data.origin, "user");
  assert.equal(document.nodes[0].data.explanation, "Detailed source-backed explanation.");
  assert.deepEqual(document.nodes[0].data.sourceIds, ["source-1"]);
  assert.equal("selected" in document.nodes[0].data, false);
  assert.equal(document.sources[0].url, "https://example.com/research");
  assert.deepEqual(document.metadata, { nodeCount: 6, edgeCount: 5, sourceCount: 1 });
});

test("export validation rejects missing node and source references", () => {
  const document = createMapExportDocument(exportTopic(), "Question", "Atlas", "en", "2026-10-17T08:00:00.000Z");
  const invalidEdge = structuredClone(document);
  invalidEdge.edges[0].target = "missing-node";
  assert.equal(MapExportDocumentSchema.safeParse(invalidEdge).success, false);

  const invalidSource = structuredClone(document);
  invalidSource.nodes[0].data.sourceIds = ["missing-source"];
  assert.equal(MapExportDocumentSchema.safeParse(invalidSource).success, false);
});

test("filenames remain useful and safe in English and Chinese", () => {
  assert.equal(sanitizeExportFilename("AI & Work: What / Why?"), "AI-Work-What-Why");
  assert.equal(sanitizeExportFilename("人类梦境：记忆 / 情绪"), "人类梦境-记忆-情绪");
  assert.equal(sanitizeExportFilename("<>:\\|?*"), "atlas-research");
});

test("PNG layout covers the full graph independently of viewport pan and zoom", () => {
  const layout = calculatePngExportLayout({ x: -320, y: 180, width: 1_500, height: 920 }, 2);
  assert.deepEqual({ width: layout.width, height: layout.height }, { width: 1_644, height: 1_064 });
  assert.equal(layout.outputWidth, 3_288);
  assert.equal(layout.outputHeight, 2_128);
  assert.equal(layout.transform, "translate(392px, -108px) scale(1)");
});

test("PNG layout scales very large graphs down and rejects unsafe high-resolution images", () => {
  const large = calculatePngExportLayout({ x: 0, y: 0, width: 9_000, height: 4_000 }, 1);
  assert.ok(large.graphScale < 1);
  assert.ok(large.width <= 6_000);
  assert.throws(() => calculatePngExportLayout({ x: 0, y: 0, width: 6_000, height: 4_000 }, 3), /image-limit/);
});
