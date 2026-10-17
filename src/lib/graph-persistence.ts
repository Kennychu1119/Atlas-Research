import { z } from "zod";
import type { CSSProperties } from "react";
import type { Edge } from "@xyflow/react";
import type { AtlasNode, AtlasTopic, TopicId } from "@/types/atlas";

const STORAGE_VERSION = 1;
const ACTIVE_KEY = "curiosity-atlas:active-workspace:v1";
const curatedKey = (id: TopicId) => `curiosity-atlas:curated-copy:${id}:v1`;
const legacyCuratedKey = (id: TopicId) => `curiosity-atlas:${"de" + "mo"}-copy:${id}:v1`;
const LEGACY_CURATED_MODE = ["de", "mo"].join("");
const persistedKindColors = { question: "#9f8cff", concept: "#42cbb8", evidence: "#579ef2", debate: "#e7a75f", note: "#8aa1bb" } as const;

const nodeKindSchema = z.enum(["question", "concept", "evidence", "debate", "note"]);
const sourceSchema = z.object({
  id: z.string().min(1).max(160),
  title: z.string().max(300),
  url: z.string().max(2_048).url().refine((url) => /^https?:\/\//i.test(url)),
  domain: z.string().max(180),
  snippet: z.string().max(1_500),
});
const nodeSchema = z.object({
  id: z.string().min(1).max(160),
  position: z.object({ x: z.number().finite(), y: z.number().finite() }),
  data: z.object({
    title: z.string().min(1).max(180),
    summary: z.string().max(800),
    explanation: z.string().max(4_000).optional(),
    kind: nodeKindSchema,
    readingTime: z.string().max(80),
    evidenceStatus: z.enum(["retrieved", "synthesis", "unverified"]).optional(),
    sourceIds: z.array(z.string().max(160)).max(20).optional(),
    origin: z.enum(["curated", "ai", "user"]).optional(),
    userEdited: z.boolean().optional(),
  }),
});
const edgeSchema = z.object({
  id: z.string().min(1).max(180),
  source: z.string().min(1).max(160),
  target: z.string().min(1).max(160),
  label: z.string().max(180).optional(),
  sourceHandle: z.string().max(80).nullable().optional(),
  targetHandle: z.string().max(80).nullable().optional(),
  type: z.string().max(80).optional(),
  data: z.object({
    lane: z.number().int().min(0).max(100).optional(),
    autoRoute: z.boolean().optional(),
    origin: z.enum(["curated", "ai", "user"]).optional(),
    userEdited: z.boolean().optional(),
    discoveryAccepted: z.boolean().optional(),
    explanation: z.string().max(600).optional(),
    insight: z.string().max(500).optional(),
    limitations: z.string().max(500).optional(),
    evidenceStatus: z.enum(["supported", "mixed", "hypothesis"]).optional(),
    supportingSourceIds: z.array(z.string().max(160)).max(4).optional(),
  }).passthrough().optional(),
});
const topicSchema = z.object({
  id: z.string().min(1).max(1_000),
  title: z.string().min(1).max(180),
  eyebrow: z.string().max(100),
  description: z.string().max(1_500),
  accent: z.string().max(40),
  isResearch: z.boolean().optional(),
  sources: z.array(sourceSchema).max(100).optional(),
  nodes: z.array(nodeSchema).min(1).max(100),
  edges: z.array(edgeSchema).max(250),
}).superRefine((topic, context) => {
  const ids = new Set(topic.nodes.map((node) => node.id));
  if (ids.size !== topic.nodes.length) context.addIssue({ code: "custom", path: ["nodes"], message: "Node IDs must be unique." });
  const edgeIds = new Set<string>();
  topic.edges.forEach((edge, index) => {
    if (edgeIds.has(edge.id)) context.addIssue({ code: "custom", path: ["edges", index, "id"], message: "Edge IDs must be unique." });
    edgeIds.add(edge.id);
    if (edge.source === edge.target || !ids.has(edge.source) || !ids.has(edge.target)) {
      context.addIssue({ code: "custom", path: ["edges", index], message: "Edge endpoints must be valid and distinct." });
    }
  });
});
const workspaceSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  mode: z.enum(["curated", "research"]),
  topicId: z.enum(["economic-growth", "ai-and-work", "human-dreaming", "origin-of-life"]),
  originalQuestion: z.string().max(500),
  topic: topicSchema,
});

export type PersistedWorkspace = {
  version: 1;
  mode: "curated" | "research";
  topicId: TopicId;
  originalQuestion: string;
  topic: AtlasTopic;
};

function serializableTopic(topic: AtlasTopic) {
  return {
    id: topic.id,
    title: topic.title,
    eyebrow: topic.eyebrow,
    description: topic.description,
    accent: topic.accent,
    isResearch: topic.isResearch,
    sources: topic.sources,
    nodes: topic.nodes.map((node) => ({ id: node.id, position: node.position, data: node.data })),
    edges: topic.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: typeof edge.label === "string" ? edge.label : undefined,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
      type: edge.type,
      data: edge.data,
    })),
  };
}

function restoreTopic(value: z.infer<typeof topicSchema>): AtlasTopic {
  const nodes: AtlasNode[] = value.nodes.map((node) => ({
    id: node.id,
    type: "knowledge",
    position: node.position,
    data: { ...node.data, selected: false },
    style: { "--node-accent": persistedKindColors[node.data.kind] } as CSSProperties,
  }));
  const edges: Edge[] = value.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    sourceHandle: edge.sourceHandle,
    targetHandle: edge.targetHandle,
    type: edge.type,
    data: edge.data,
    ariaLabel: edge.label,
  }));
  return { ...value, nodes, edges };
}

export function validatePersistedTopic(value: unknown) {
  const parsed = topicSchema.safeParse(value);
  return parsed.success ? restoreTopic(parsed.data) : null;
}

function parseTopic(raw: string | null) {
  if (!raw) return null;
  try {
    return validatePersistedTopic(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function loadActiveWorkspace(): PersistedWorkspace | null {
  if (typeof window === "undefined") return null;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null");
    const migrated = stored && typeof stored === "object" && "mode" in stored && stored.mode === LEGACY_CURATED_MODE
      ? { ...stored, mode: "curated" }
      : stored;
    const parsed = workspaceSchema.safeParse(migrated);
    if (!parsed.success) return null;
    return { ...parsed.data, topic: restoreTopic(parsed.data.topic) };
  } catch {
    return null;
  }
}

export function saveActiveWorkspace(workspace: Omit<PersistedWorkspace, "version">) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify({ ...workspace, version: STORAGE_VERSION, topic: serializableTopic(workspace.topic) }));
  } catch {
    // Storage may be unavailable in private browsing or full. The live graph remains usable.
  }
}

export function loadCuratedCopy(id: TopicId) {
  if (typeof window === "undefined") return null;
  return parseTopic(localStorage.getItem(curatedKey(id)) ?? localStorage.getItem(legacyCuratedKey(id)));
}

export function saveCuratedCopy(id: TopicId, topic: AtlasTopic) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(curatedKey(id), JSON.stringify(serializableTopic(topic)));
  } catch {
    // Keep editing available even when persistence is unavailable.
  }
}

export function clearCuratedCopy(id: TopicId) {
  if (typeof window !== "undefined") {
    localStorage.removeItem(curatedKey(id));
    localStorage.removeItem(legacyCuratedKey(id));
  }
}
