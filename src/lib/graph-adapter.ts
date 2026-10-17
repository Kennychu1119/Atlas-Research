import type { CSSProperties } from "react";
import type { AtlasNode, AtlasTopic, ResearchGraph, ResearchNode, ResearchNodeKind } from "@/types/atlas";

const kindColors: Record<ResearchNodeKind, string> = {
  question: "#9f8cff",
  concept: "#42cbb8",
  evidence: "#579ef2",
  debate: "#e7a75f",
};

function toAtlasNode(node: ResearchNode, position: { x: number; y: number }): AtlasNode {
  return {
    id: node.id,
    type: "knowledge",
    position,
    data: {
      title: node.label,
      summary: node.summary,
      kind: node.type,
      readingTime: "Live research",
      explanation: node.explanation,
      evidenceStatus: node.evidenceStatus,
      sourceIds: node.sourceIds,
      origin: "ai",
    },
    style: { "--node-accent": kindColors[node.type] } as CSSProperties,
  };
}

export function researchGraphToTopic(graph: ResearchGraph): AtlasTopic {
  const question = graph.nodes.find((node) => node.type === "question") ?? graph.nodes[0];
  const surroundingNodes = graph.nodes.filter((node) => node.id !== question.id);
  const nodes = [
    toAtlasNode(question, { x: 460, y: 320 }),
    ...surroundingNodes.map((node, index) => {
      const angle = -Math.PI / 2 + index * 2 * Math.PI / surroundingNodes.length;
      return toAtlasNode(node, { x: 460 + Math.cos(angle) * 460, y: 320 + Math.sin(angle) * 320 });
    }),
  ];

  return {
    id: `research-${graph.nodes.map((node) => node.id).join("-")}`,
    title: graph.title,
    eyebrow: "Live web research",
    description: graph.summary,
    accent: "#79d9d0",
    isResearch: true,
    sources: graph.sources,
    nodes,
    edges: graph.edges.map((edge, index) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.relationship,
      type: "knowledge",
      data: { lane: index % 5, autoRoute: true },
      ariaLabel: edge.relationship,
      labelStyle: { fill: "#4c6279", fontSize: 10, fontWeight: 600 },
      labelBgStyle: { fill: "rgba(247, 252, 255, 0.82)", fillOpacity: 0.9 },
      labelBgPadding: [5, 3] as [number, number],
      labelBgBorderRadius: 6,
    })),
  };
}
