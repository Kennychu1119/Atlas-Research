import type { Edge, Node } from "@xyflow/react";

export type TopicId = "economic-growth" | "ai-and-work" | "human-dreaming" | "origin-of-life";

export type ResearchNodeKind = "question" | "concept" | "evidence" | "debate";

export type NodeKind = ResearchNodeKind | "note";

export type ContentOrigin = "curated" | "ai" | "user";

export type EvidenceStatus = "retrieved" | "synthesis" | "unverified";

export type ResearchSource = {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
};

export type ResearchNode = {
  id: string;
  label: string;
  type: ResearchNodeKind;
  summary: string;
  explanation: string;
  evidenceStatus: EvidenceStatus;
  sourceIds: string[];
};

export type ResearchEdge = {
  id: string;
  source: string;
  target: string;
  relationship: string;
};

export type ResearchGraph = {
  title: string;
  summary: string;
  nodes: ResearchNode[];
  edges: ResearchEdge[];
  sources: ResearchSource[];
};

export type ExpansionContextNode = Pick<ResearchNode, "id" | "label" | "type" | "summary">;

export type ExpansionRequest = {
  question: string;
  selectedNode: ResearchNode;
  graph: {
    title: string;
    summary: string;
    nodes: ExpansionContextNode[];
    edges: ResearchEdge[];
  };
};

export type ExpansionResult = {
  nodes: ResearchNode[];
  edges: ResearchEdge[];
  sources: ResearchSource[];
};

export type DiscoveryEvidenceStatus = "supported" | "mixed" | "hypothesis";

export type DiscoveryContextNode = Pick<ResearchNode, "id" | "label" | "type" | "summary">;

export type DiscoveryRequest = {
  question: string;
  graph: {
    title: string;
    summary: string;
    nodes: DiscoveryContextNode[];
    edges: ResearchEdge[];
  };
  focus?: { sourceNodeId: string; targetNodeId: string };
};

export type ConnectionSuggestion = {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  relationshipLabel: string;
  explanation: string;
  insight: string;
  supportingSourceIds: string[];
  evidenceStatus: DiscoveryEvidenceStatus;
  limitations: string;
};

export type DiscoveryResult = {
  suggestions: ConnectionSuggestion[];
  sources: ResearchSource[];
  notice?: string;
};

export type AtlasNodeData = Record<string, unknown> & {
  title: string;
  summary: string;
  kind: NodeKind;
  readingTime: string;
  selected?: boolean;
  explanation?: string;
  evidenceStatus?: EvidenceStatus;
  sourceIds?: string[];
  origin?: ContentOrigin;
  userEdited?: boolean;
  isNew?: boolean;
  discoveryHighlight?: "source" | "target";
};

export type AtlasNode = Node<AtlasNodeData, "knowledge">;

export type AtlasTopic = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  accent: string;
  nodes: AtlasNode[];
  edges: Edge[];
  sources?: ResearchSource[];
  isResearch?: boolean;
};
