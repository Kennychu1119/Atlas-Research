import { z } from "zod";
import type { Edge } from "@xyflow/react";
import type { AtlasTopic } from "@/types/atlas";

export const MAP_EXPORT_SCHEMA_VERSION = 1 as const;

const sourceSchema = z.object({
  id: z.string().min(1).max(160),
  title: z.string().max(300),
  url: z.string().max(2_048).url().refine((url) => /^https?:\/\//i.test(url)),
  domain: z.string().max(180),
  snippet: z.string().max(1_500),
}).strict();

const nodeDataSchema = z.object({
  title: z.string().min(1).max(180),
  summary: z.string().max(800),
  kind: z.enum(["question", "concept", "evidence", "debate", "note"]),
  readingTime: z.string().max(80),
  explanation: z.string().max(4_000).optional(),
  evidenceStatus: z.enum(["retrieved", "synthesis", "unverified"]).optional(),
  sourceIds: z.array(z.string().max(160)).max(20),
  origin: z.enum(["curated", "ai", "user"]).optional(),
  userEdited: z.boolean().optional(),
}).strict();

const exportedNodeSchema = z.object({
  id: z.string().min(1).max(160),
  type: z.literal("knowledge"),
  position: z.object({ x: z.number().finite(), y: z.number().finite() }).strict(),
  data: nodeDataSchema,
}).strict();

const edgeDataSchema = z.object({
  origin: z.enum(["curated", "ai", "user"]).optional(),
  userEdited: z.boolean().optional(),
  discoveryAccepted: z.boolean().optional(),
  explanation: z.string().max(600).optional(),
  insight: z.string().max(500).optional(),
  limitations: z.string().max(500).optional(),
  evidenceStatus: z.enum(["supported", "mixed", "hypothesis"]).optional(),
  supportingSourceIds: z.array(z.string().max(160)).max(20).optional(),
  autoRoute: z.boolean().optional(),
  lane: z.number().int().min(0).max(100).optional(),
}).strict();

const exportedEdgeSchema = z.object({
  id: z.string().min(1).max(180),
  source: z.string().min(1).max(160),
  target: z.string().min(1).max(160),
  relationship: z.string().max(180).optional(),
  sourceHandle: z.string().max(80).nullable().optional(),
  targetHandle: z.string().max(80).nullable().optional(),
  type: z.string().max(80).optional(),
  data: edgeDataSchema.optional(),
}).strict();

export const MapExportDocumentSchema = z.object({
  schemaVersion: z.literal(MAP_EXPORT_SCHEMA_VERSION),
  exportedAt: z.string().datetime(),
    application: z.object({ name: z.literal("Atlas Research"), format: z.literal("knowledge-map") }).strict(),
  atlas: z.object({
    id: z.string().min(1).max(1_000),
    title: z.string().min(1).max(180),
    description: z.string().max(1_500),
    originalQuestion: z.string().max(500),
    accent: z.string().max(40),
    kind: z.enum(["curated", "research"]),
    locale: z.enum(["zh", "en"]),
  }).strict(),
  nodes: z.array(exportedNodeSchema).min(1).max(100),
  edges: z.array(exportedEdgeSchema).max(250),
  sources: z.array(sourceSchema).max(100),
  metadata: z.object({ nodeCount: z.number().int().nonnegative(), edgeCount: z.number().int().nonnegative(), sourceCount: z.number().int().nonnegative() }).strict(),
}).strict().superRefine((document, context) => {
  const nodeIds = new Set(document.nodes.map((node) => node.id));
  const sourceIds = new Set(document.sources.map((source) => source.id));
  document.edges.forEach((edge, index) => {
    if (edge.source === edge.target || !nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      context.addIssue({ code: "custom", path: ["edges", index], message: "Exported edge endpoints must reference distinct exported nodes." });
    }
    edge.data?.supportingSourceIds?.forEach((sourceId, sourceIndex) => {
      if (!sourceIds.has(sourceId)) context.addIssue({ code: "custom", path: ["edges", index, "data", "supportingSourceIds", sourceIndex], message: "Exported edge source references must exist." });
    });
  });
  document.nodes.forEach((node, nodeIndex) => node.data.sourceIds.forEach((sourceId, sourceIndex) => {
    if (!sourceIds.has(sourceId)) context.addIssue({ code: "custom", path: ["nodes", nodeIndex, "data", "sourceIds", sourceIndex], message: "Exported node source references must exist." });
  }));
  if (document.metadata.nodeCount !== document.nodes.length || document.metadata.edgeCount !== document.edges.length || document.metadata.sourceCount !== document.sources.length) {
    context.addIssue({ code: "custom", path: ["metadata"], message: "Export metadata counts must match the document." });
  }
});

export type MapExportDocument = z.infer<typeof MapExportDocumentSchema>;

export type PngExportLayout = {
  graphScale: number;
  width: number;
  height: number;
  outputWidth: number;
  outputHeight: number;
  transform: string;
};

export function calculatePngExportLayout(
  bounds: { x: number; y: number; width: number; height: number },
  scale: 1 | 2 | 3,
  padding = 72,
): PngExportLayout {
  if (![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite) || bounds.width <= 0 || bounds.height <= 0) {
    throw new Error("invalid-bounds");
  }

  const maxBaseSide = 6_000;
  const graphScale = Math.min(1, (maxBaseSide - padding * 2) / bounds.width, (maxBaseSide - padding * 2) / bounds.height);
  const width = Math.ceil(bounds.width * graphScale + padding * 2);
  const height = Math.ceil(bounds.height * graphScale + padding * 2);
  const outputWidth = width * scale;
  const outputHeight = height * scale;
  if (outputWidth > 12_000 || outputHeight > 12_000 || outputWidth * outputHeight > 48_000_000) {
    throw new Error("image-limit");
  }

  return {
    graphScale,
    width,
    height,
    outputWidth,
    outputHeight,
    transform: `translate(${padding - bounds.x * graphScale}px, ${padding - bounds.y * graphScale}px) scale(${graphScale})`,
  };
}

function safeEdgeData(data: Edge["data"]): z.infer<typeof edgeDataSchema> | undefined {
  if (!data) return undefined;
  const value = data as Record<string, unknown>;
  const result: z.infer<typeof edgeDataSchema> = {};
  if (value.origin === "curated" || value.origin === "ai" || value.origin === "user") result.origin = value.origin;
  if (typeof value.userEdited === "boolean") result.userEdited = value.userEdited;
  if (typeof value.discoveryAccepted === "boolean") result.discoveryAccepted = value.discoveryAccepted;
  if (typeof value.explanation === "string") result.explanation = value.explanation.slice(0, 600);
  if (typeof value.insight === "string") result.insight = value.insight.slice(0, 500);
  if (typeof value.limitations === "string") result.limitations = value.limitations.slice(0, 500);
  if (value.evidenceStatus === "supported" || value.evidenceStatus === "mixed" || value.evidenceStatus === "hypothesis") result.evidenceStatus = value.evidenceStatus;
  if (Array.isArray(value.supportingSourceIds)) result.supportingSourceIds = value.supportingSourceIds.filter((item): item is string => typeof item === "string").slice(0, 20);
  if (typeof value.autoRoute === "boolean") result.autoRoute = value.autoRoute;
  if (typeof value.lane === "number" && Number.isInteger(value.lane) && value.lane >= 0 && value.lane <= 100) result.lane = value.lane;
  return Object.keys(result).length > 0 ? result : undefined;
}

export function createMapExportDocument(topic: AtlasTopic, originalQuestion: string, title: string, locale: "zh" | "en", exportedAt = new Date().toISOString()): MapExportDocument {
  const document = {
    schemaVersion: MAP_EXPORT_SCHEMA_VERSION,
    exportedAt,
    application: { name: "Atlas Research", format: "knowledge-map" },
    atlas: {
      id: topic.id,
      title,
      description: topic.description,
      originalQuestion,
      accent: topic.accent,
      kind: topic.isResearch ? "research" : "curated",
      locale,
    },
    nodes: topic.nodes.map((node) => ({
      id: node.id,
      type: "knowledge" as const,
      position: { x: node.position.x, y: node.position.y },
      data: {
        title: node.data.title,
        summary: node.data.summary,
        kind: node.data.kind,
        readingTime: node.data.readingTime,
        ...(node.data.explanation ? { explanation: node.data.explanation } : {}),
        ...(node.data.evidenceStatus ? { evidenceStatus: node.data.evidenceStatus } : {}),
        sourceIds: [...(node.data.sourceIds ?? [])],
        ...(node.data.origin ? { origin: node.data.origin } : {}),
        ...(typeof node.data.userEdited === "boolean" ? { userEdited: node.data.userEdited } : {}),
      },
    })),
    edges: topic.edges.map((edge) => {
      const data = safeEdgeData(edge.data);
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        ...(typeof edge.label === "string" ? { relationship: edge.label } : {}),
        ...(edge.sourceHandle !== undefined ? { sourceHandle: edge.sourceHandle } : {}),
        ...(edge.targetHandle !== undefined ? { targetHandle: edge.targetHandle } : {}),
        ...(edge.type ? { type: edge.type } : {}),
        ...(data ? { data } : {}),
      };
    }),
    sources: (topic.sources ?? []).map((source) => ({ ...source })),
    metadata: { nodeCount: topic.nodes.length, edgeCount: topic.edges.length, sourceCount: topic.sources?.length ?? 0 },
  };
  return MapExportDocumentSchema.parse(document);
}

export function sanitizeExportFilename(title: string) {
  const cleaned = title.normalize("NFKC").replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/-+/g, "-").replace(/^[-_.]+|[-_.]+$/g, "").slice(0, 80);
  return cleaned || "atlas-research";
}
