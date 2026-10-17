import { test } from "node:test";
import assert from "node:assert/strict";
import { researchGraphToTopic } from "../src/lib/graph-adapter.ts";
import { routeBetween, facingHandles, portExit } from "../src/lib/graph-routing.ts";

test("3–8 node maps reserve non-overlapping, fixed-size card rectangles", () => {
  for (let count = 3; count <= 8; count++) {
    const nodes = Array.from({ length: count }, (_, index) => ({
      id: "n" + index, label: "Long title ".repeat(8), type: index === 0 ? "question" : "concept",
      summary: "Summary", explanation: "Explanation", evidenceStatus: "synthesis", sourceIds: [],
    }));
    const topic = researchGraphToTopic({ title: "Test", summary: "Overview", nodes, edges: [], sources: [] });
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const a = topic.nodes[i].position, b = topic.nodes[j].position;
        assert.ok(Math.abs(a.x - b.x) >= 260 || Math.abs(a.y - b.y) >= 188, "Cards need space beyond their 220×148 rectangles");
      }
    }
  }
});

test("routing goes around intermediate nodes rather than through them", () => {
  const box = { id: "obstacle", x: 80, y: -40, width: 160, height: 80 };
  const route = routeBetween({ x: 0, y: 0 }, { x: 350, y: 0 }, [box]);
  assert.ok(route.length >= 4);
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    assert.ok(a.x === b.x || a.y === b.y);
    if (a.x === b.x) {
      assert.ok(!(a.x > box.x && a.x < box.x + box.width && Math.max(a.y, b.y) > box.y && Math.min(a.y, b.y) < box.y + box.height));
    } else {
      assert.ok(!(a.y > box.y && a.y < box.y + box.height && Math.max(a.x, b.x) > box.x && Math.min(a.x, b.x) < box.x + box.width));
    }
  }
});

test("handle choice follows relative direction, including after dragging", () => {
  assert.deepEqual(facingHandles({ x: 0, y: 0 }, { x: 400, y: 10 }), { sourceHandle: "right-source", targetHandle: "left-target" });
  assert.deepEqual(facingHandles({ x: 0, y: 0 }, { x: 10, y: -400 }), { sourceHandle: "top-source", targetHandle: "bottom-target" });
  assert.deepEqual(facingHandles({ x: 600, y: 0 }, { x: 400, y: 10 }), { sourceHandle: "left-source", targetHandle: "right-target" });
});

test("initial research layouts have a clear route for every possible connection", () => {
  for (let count = 3; count <= 8; count++) {
    const nodes = Array.from({ length: count }, (_, index) => ({
      id: "n" + index, label: "Node", type: index === 0 ? "question" : "concept",
      summary: "Summary", explanation: "Explanation", evidenceStatus: "synthesis", sourceIds: [],
    }));
    const topic = researchGraphToTopic({ title: "Test", summary: "Overview", nodes, edges: [], sources: [] });
    const port = (node, side, fraction) => ({
      x: node.position.x + (side === "left" ? 0 : side === "right" ? 220 : 220 * fraction),
      y: node.position.y + (side === "top" ? 0 : side === "bottom" ? 148 : 148 * fraction),
    });
    for (const source of topic.nodes) for (const target of topic.nodes) {
      if (source === target) continue;
      const handles = facingHandles(source.position, target.position);
      const from = handles.sourceHandle.split("-")[0], to = handles.targetHandle.split("-")[0];
      for (let lane = 0; lane < 5; lane++) {
        const clearance = 18 + lane * 5;
        const boxes = topic.nodes.map((node) => ({ id: node.id,
          x: node.position.x - clearance, y: node.position.y - clearance,
          width: 220 + 2 * clearance, height: 148 + 2 * clearance,
        }));
        const route = routeBetween(portExit(port(source, from, .65), from, clearance), portExit(port(target, to, .35), to, clearance), boxes);
        assert.ok(route.length >= 2, `${count} nodes, ${source.id} → ${target.id}, lane ${lane}`);
      }
    }
  }
});
