import type { CSSProperties } from "react";
import type { Edge } from "@xyflow/react";
import type { AtlasNode, AtlasTopic, ExpansionResult, NodeKind, ResearchEdge, ResearchGraph, ResearchNode } from "@/types/atlas";

const NODE_WIDTH = 220;
const NODE_HEIGHT = 148;
const NODE_GAP = 42;

const kindColors: Record<NodeKind, string> = {
  question: "#9f8cff",
  concept: "#42cbb8",
  evidence: "#579ef2",
  debate: "#e7a75f",
  note: "#8aa1bb",
};

function normalizedText(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[\p{P}\p{S}_]+/gu, " ").replace(/\s+/g, " ").trim();
}

function conceptTokens(value: string) {
  const normalized = normalizedText(value);
  if (normalized.includes(" ")) return new Set(normalized.split(" ").filter((token) => token.length > 1));
  const characters = Array.from(normalized);
  return new Set(characters.length < 2 ? characters : characters.slice(0, -1).map((character, index) => character + characters[index + 1]));
}

export function conceptsAreSimilar(left: string, right: string) {
  const a = normalizedText(left);
  const b = normalizedText(right);
  if (!a || !b) return false;
  if (a === b) return true;
  if (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a)) && Math.min(a.length, b.length) / Math.max(a.length, b.length) >= 0.72) return true;
  const aTokens = conceptTokens(a);
  const bTokens = conceptTokens(b);
  const intersection = [...aTokens].filter((token) => bTokens.has(token)).length;
  const union = new Set([...aTokens, ...bTokens]).size;
  return union > 0 && intersection / union >= 0.68;
}

export function reconcileExpansion(existingNodes: ResearchNode[], existingEdges: ResearchEdge[], expansion: ExpansionResult): ExpansionResult {
  const idMap = new Map<string, string>();
  const acceptedNodes: ResearchNode[] = [];

  expansion.nodes.forEach((node) => {
    const match = [...existingNodes, ...acceptedNodes].find((candidate) => conceptsAreSimilar(candidate.label, node.label));
    if (match) idMap.set(node.id, match.id);
    else {
      idMap.set(node.id, node.id);
      acceptedNodes.push(node);
    }
  });

  const validNodeIds = new Set([...existingNodes.map((node) => node.id), ...acceptedNodes.map((node) => node.id)]);
  const edgeIds = new Set(existingEdges.map((edge) => edge.id));
  const edgeKeys = new Set(existingEdges.map((edge) => `${edge.source}|${edge.target}|${normalizedText(edge.relationship)}`));
  const acceptedEdges: ResearchEdge[] = [];
  expansion.edges.forEach((edge) => {
    const source = idMap.get(edge.source) ?? edge.source;
    const target = idMap.get(edge.target) ?? edge.target;
    const key = `${source}|${target}|${normalizedText(edge.relationship)}`;
    if (source === target || !validNodeIds.has(source) || !validNodeIds.has(target) || edgeIds.has(edge.id) || edgeKeys.has(key)) return;
    edgeIds.add(edge.id);
    edgeKeys.add(key);
    acceptedEdges.push({ ...edge, source, target });
  });

  const connectedNodeIds = new Set(acceptedEdges.flatMap((edge) => [edge.source, edge.target]));
  return {
    nodes: acceptedNodes.filter((node) => connectedNodeIds.has(node.id)),
    edges: acceptedEdges,
    sources: expansion.sources,
  };
}

export function mergeResearchExpansion(graph: ResearchGraph, expansion: ExpansionResult) {
  const sourceIdMap = new Map<string, string>();
  const mergedSources = [...graph.sources];
  expansion.sources.forEach((source) => {
    const existing = mergedSources.find((candidate) => candidate.url === source.url);
    if (existing) sourceIdMap.set(source.id, existing.id);
    else {
      sourceIdMap.set(source.id, source.id);
      mergedSources.push(source);
    }
  });
  const remappedExpansion = {
    ...expansion,
    nodes: expansion.nodes.map((node) => ({ ...node, sourceIds: node.sourceIds.map((id) => sourceIdMap.get(id) ?? id) })),
  };
  const reconciled = reconcileExpansion(graph.nodes, graph.edges, remappedExpansion);
  const referencedSourceIds = new Set(reconciled.nodes.flatMap((node) => node.sourceIds));
  const sources = mergedSources.filter((source) => graph.sources.some((existing) => existing.id === source.id) || referencedSourceIds.has(source.id));
  const addedNodeIds = reconciled.nodes.map((node) => node.id);
  const addedEdgeIds = reconciled.edges.map((edge) => edge.id);

  return {
    graph: {
      ...graph,
      nodes: [...graph.nodes, ...reconciled.nodes],
      edges: [...graph.edges, ...reconciled.edges],
      sources,
    },
    addedNodeIds,
    addedEdgeIds,
  };
}

export function topicToResearchGraph(topic: AtlasTopic): ResearchGraph {
  const nodeIds = new Set(topic.nodes.map((node) => node.id));
  return {
    title: topic.title,
    summary: topic.description,
    nodes: topic.nodes.map((node) => ({
      id: node.id,
      label: node.data.title,
      type: node.data.kind === "note" || (node.data.kind === "evidence" && (node.data.userEdited || node.data.origin === "user")) ? "concept" : node.data.kind,
      summary: node.data.summary,
      explanation: node.data.explanation ?? node.data.summary,
      evidenceStatus: node.data.userEdited || node.data.origin === "user" ? "unverified" : node.data.evidenceStatus ?? "synthesis",
      sourceIds: node.data.userEdited || node.data.origin === "user" ? [] : node.data.sourceIds ?? [],
    })),
    edges: topic.edges
      .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
      .map((edge) => ({ id: edge.id, source: edge.source, target: edge.target, relationship: typeof edge.label === "string" ? edge.label : "related to" })),
    sources: topic.sources ?? [],
  };
}

function overlaps(position: { x: number; y: number }, nodes: AtlasNode[]) {
  return nodes.some((node) =>
    position.x < node.position.x + NODE_WIDTH + NODE_GAP &&
    position.x + NODE_WIDTH + NODE_GAP > node.position.x &&
    position.y < node.position.y + NODE_HEIGHT + NODE_GAP &&
    position.y + NODE_HEIGHT + NODE_GAP > node.position.y,
  );
}

export function expansionPositions(parent: AtlasNode, count: number, existingNodes: AtlasNode[]) {
  const placed = [...existingNodes];
  const positions: { x: number; y: number }[] = [];
  const center = existingNodes.reduce((value, node) => ({ x: value.x + node.position.x, y: value.y + node.position.y }), { x: 0, y: 0 });
  center.x /= Math.max(existingNodes.length, 1);
  center.y /= Math.max(existingNodes.length, 1);
  const outwardAngle = Math.atan2(parent.position.y - center.y, parent.position.x - center.x) || -Math.PI / 2;

  for (let index = 0; index < count; index++) {
    let chosen: { x: number; y: number } | null = null;
    for (const radius of [300, 430, 570, 720]) {
      for (let step = 0; step < 20; step++) {
        const direction = step === 0 ? 0 : Math.ceil(step / 2) * (step % 2 ? 1 : -1);
        const angle = outwardAngle + direction * Math.PI / 10 + index * Math.PI / 12;
        const candidate = { x: Math.round(parent.position.x + Math.cos(angle) * radius), y: Math.round(parent.position.y + Math.sin(angle) * radius) };
        if (!overlaps(candidate, placed)) {
          chosen = candidate;
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) {
      const rightEdge = Math.max(...placed.map((node) => node.position.x + NODE_WIDTH));
      chosen = { x: rightEdge + NODE_GAP * 2, y: parent.position.y + index * (NODE_HEIGHT + NODE_GAP) };
    }
    positions.push(chosen);
    placed.push({ id: `layout-${index}`, type: "knowledge", position: chosen, data: { title: "", summary: "", kind: "concept", readingTime: "" } });
  }
  return positions;
}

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
      isNew: true,
    },
    style: { "--node-accent": kindColors[node.type] } as CSSProperties,
  };
}

function toAtlasEdge(edge: ResearchEdge, index: number): Edge {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.relationship,
    type: "knowledge",
    data: { lane: index % 5, autoRoute: true },
    ariaLabel: edge.relationship,
  };
}

export function mergeExpansionIntoTopic(
  topic: AtlasTopic,
  graph: ResearchGraph,
  addedNodeIds: string[],
  addedEdgeIds: string[],
  parentId: string,
  currentNodes: AtlasNode[],
  currentEdges: Edge[],
): AtlasTopic {
  const parent = currentNodes.find((node) => node.id === parentId) ?? currentNodes[0];
  const newResearchNodes = addedNodeIds.map((id) => graph.nodes.find((node) => node.id === id)).filter((node): node is ResearchNode => Boolean(node));
  const positions = expansionPositions(parent, newResearchNodes.length, currentNodes);
  const nodes = [...currentNodes, ...newResearchNodes.map((node, index) => toAtlasNode(node, positions[index]))];
  const currentEdgeIds = new Set(currentEdges.map((edge) => edge.id));
  const newEdges = addedEdgeIds
    .map((id) => graph.edges.find((edge) => edge.id === id))
    .filter((edge): edge is ResearchEdge => edge !== undefined)
    .filter((edge) => !currentEdgeIds.has(edge.id))
    .map((edge, index) => toAtlasEdge(edge, currentEdges.length + index));
  return { ...topic, eyebrow: "Live web research", isResearch: true, nodes, edges: [...currentEdges, ...newEdges], sources: graph.sources };
}
