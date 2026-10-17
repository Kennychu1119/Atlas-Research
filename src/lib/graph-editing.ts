import type { CSSProperties } from "react";
import type { Edge } from "@xyflow/react";
import type { AtlasNode, ConnectionSuggestion, NodeKind } from "@/types/atlas";

export type GraphSnapshot = { nodes: AtlasNode[]; edges: Edge[] };

export type EditableNodeFields = {
  title: string;
  summary: string;
  explanation: string;
  kind: NodeKind;
};

export const nodeKindColors: Record<NodeKind, string> = {
  question: "#9f8cff",
  concept: "#42cbb8",
  evidence: "#579ef2",
  debate: "#e7a75f",
  note: "#8aa1bb",
};

function uniqueId(prefix: string) {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

export function nodeStyle(kind: NodeKind) {
  return { "--node-accent": nodeKindColors[kind] } as CSSProperties;
}

export function createManualNode(kind: NodeKind, position: { x: number; y: number }, id = uniqueId(`user-${kind}`)): AtlasNode {
  const label = kind === "note" ? "Untitled note" : `Untitled ${kind}`;
  return {
    id,
    type: "knowledge",
    position,
    data: {
      title: label,
      summary: "Add a short summary in the detail panel.",
      explanation: "",
      kind,
      readingTime: "Personal note",
      evidenceStatus: "unverified",
      sourceIds: [],
      origin: "user",
      isNew: true,
    },
    style: nodeStyle(kind),
  };
}

export function updateNodeContent(node: AtlasNode, fields: EditableNodeFields): AtlasNode {
  return {
    ...node,
    data: {
      ...node.data,
      title: fields.title.trim(),
      summary: fields.summary.trim(),
      explanation: fields.explanation.trim(),
      kind: fields.kind,
      userEdited: node.data.origin !== "user" || node.data.userEdited,
      isNew: false,
    },
    style: nodeStyle(fields.kind),
  };
}

export function duplicateNode(node: AtlasNode, id = uniqueId("user-copy")): AtlasNode {
  return {
    ...node,
    id,
    position: { x: node.position.x + 36, y: node.position.y + 36 },
    selected: false,
    data: {
      ...node.data,
      title: `${node.data.title} copy`,
      origin: "user",
      userEdited: true,
      sourceIds: [],
      evidenceStatus: "unverified",
      readingTime: "Personal note",
      isNew: true,
      selected: false,
    },
  };
}

export function removeNode(snapshot: GraphSnapshot, nodeId: string): GraphSnapshot {
  return {
    nodes: snapshot.nodes.filter((node) => node.id !== nodeId),
    edges: snapshot.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
  };
}

export function canConnect(edges: Edge[], source: string | null, target: string | null) {
  if (!source || !target || source === target) return false;
  return !edges.some((edge) => edge.source === source && edge.target === target);
}

export function hasConnectionBetween(edges: Edge[], source: string, target: string) {
  return edges.some((edge) => (edge.source === source && edge.target === target) || (edge.source === target && edge.target === source));
}

export function createManualEdge(source: string, target: string, index: number, id = uniqueId("user-edge")): Edge {
  return {
    id,
    source,
    target,
    label: "related to",
    type: "knowledge",
    data: { lane: index % 5, autoRoute: true, origin: "user" },
    ariaLabel: "related to",
  };
}

export function createDiscoveryEdge(suggestion: ConnectionSuggestion, index: number, id = uniqueId("discovery-edge")): Edge {
  return {
    id,
    source: suggestion.sourceNodeId,
    target: suggestion.targetNodeId,
    label: suggestion.relationshipLabel,
    type: "knowledge",
    data: {
      lane: index % 5,
      autoRoute: true,
      origin: "ai",
      discoveryAccepted: true,
      explanation: suggestion.explanation,
      insight: suggestion.insight,
      limitations: suggestion.limitations,
      evidenceStatus: suggestion.evidenceStatus,
      supportingSourceIds: suggestion.supportingSourceIds,
    },
    ariaLabel: suggestion.relationshipLabel,
  };
}

export function createDiscoveryPreviewEdge(suggestion: ConnectionSuggestion): Edge {
  return {
    id: `preview-${suggestion.id}`,
    source: suggestion.sourceNodeId,
    target: suggestion.targetNodeId,
    label: suggestion.relationshipLabel,
    type: "knowledge",
    data: { autoRoute: true, isPreview: true, lane: 0 },
    style: { stroke: "#6c65d8", strokeWidth: 2, strokeDasharray: "7 6" },
    ariaLabel: `Suggested connection: ${suggestion.relationshipLabel}`,
  };
}

export function updateEdgeRelationship(edge: Edge, relationship: string): Edge {
  const label = relationship.trim() || "related to";
  return { ...edge, label, ariaLabel: label, data: { ...edge.data, userEdited: true } };
}

export function cloneSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
  return {
    nodes: snapshot.nodes.map((node) => ({ ...node, position: { ...node.position }, data: { ...node.data }, style: { ...node.style } })),
    edges: snapshot.edges.map((edge) => ({ ...edge, data: edge.data ? { ...edge.data } : undefined, style: edge.style ? { ...edge.style } : undefined })),
  };
}

export function snapshotsEqual(left: GraphSnapshot, right: GraphSnapshot) {
  return JSON.stringify(left) === JSON.stringify(right);
}
