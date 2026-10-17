import { z } from "zod";
import type { DiscoveryRequest, DiscoveryResult, ResearchSource } from "@/types/atlas";

const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/i, "Use a short identifier with letters, numbers, and hyphens.");
const nodeSchema = z.object({
  id: identifier,
  label: z.string().trim().min(1).max(120),
  type: z.enum(["question", "concept", "evidence", "debate"]),
  summary: z.string().trim().min(1).max(400),
}).strict();
const edgeSchema = z.object({
  id: z.string().min(1).max(180),
  source: identifier,
  target: identifier,
  relationship: z.string().trim().min(1).max(120),
}).strict();
const focusSchema = z.object({ sourceNodeId: identifier, targetNodeId: identifier }).strict();

export function connectionPairKey(source: string, target: string) {
  return [source, target].sort().join("|");
}

export function dismissDiscoverySuggestion(result: DiscoveryResult, suggestionId: string): DiscoveryResult {
  const suggestions = result.suggestions.filter((suggestion) => suggestion.id !== suggestionId);
  return { ...result, suggestions, notice: suggestions.length === 0 ? "All suggestions were dismissed. Your graph was not changed." : result.notice };
}

export const DiscoveryRequestSchema = z.object({
  // Keep discovery consistent with research: short questions are valid,
  // including concise Chinese input, while still requiring meaningful text.
  question: z.string().trim().min(2, "Ask a research question with at least 2 letters or numbers.").max(500, "Keep questions under 500 characters.").regex(/[\p{L}\p{N}]/u, "Enter a meaningful research question."),
  graph: z.object({
    title: z.string().trim().min(1).max(180),
    summary: z.string().trim().max(800),
    nodes: z.array(nodeSchema).min(3).max(32),
    edges: z.array(edgeSchema).max(64),
  }).strict(),
  focus: focusSchema.optional(),
}).strict().superRefine((request, context) => {
  const nodeIds = new Set<string>();
  request.graph.nodes.forEach((node, index) => {
    if (nodeIds.has(node.id)) context.addIssue({ code: "custom", path: ["graph", "nodes", index, "id"], message: "Node IDs must be unique." });
    nodeIds.add(node.id);
  });
  const edgeIds = new Set<string>();
  const edgePairs = new Set<string>();
  request.graph.edges.forEach((edge, index) => {
    if (edgeIds.has(edge.id)) context.addIssue({ code: "custom", path: ["graph", "edges", index, "id"], message: "Edge IDs must be unique." });
    edgeIds.add(edge.id);
    edgePairs.add(connectionPairKey(edge.source, edge.target));
    if (edge.source === edge.target || !nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      context.addIssue({ code: "custom", path: ["graph", "edges", index], message: "Every edge endpoint must reference a distinct existing node." });
    }
  });
  if (request.focus) {
    if (request.focus.sourceNodeId === request.focus.targetNodeId || !nodeIds.has(request.focus.sourceNodeId) || !nodeIds.has(request.focus.targetNodeId)) {
      context.addIssue({ code: "custom", path: ["focus"], message: "Focused nodes must be distinct nodes in the graph." });
    } else if (edgePairs.has(connectionPairKey(request.focus.sourceNodeId, request.focus.targetNodeId))) {
      context.addIssue({ code: "custom", path: ["focus"], message: "Focused nodes must not already be connected." });
    }
  }
});

const sourceSchema = z.object({
  id: identifier,
  title: z.string().trim().min(1).max(180),
  url: z.string().url().refine((url) => /^https?:\/\//i.test(url)),
  domain: z.string().trim().min(1).max(120),
  snippet: z.string().trim().min(1).max(800),
}).strict();

export const CandidatePairsSchema = z.object({
  pairs: z.array(z.object({
    sourceNodeId: identifier,
    targetNodeId: identifier,
    researchAngle: z.string().trim().min(1).max(240),
  }).strict()).max(3),
}).strict();

const candidateEnvelopeSchema = z.object({
  pairs: z.array(z.unknown()).max(12),
}).passthrough();

const candidatePairInputSchema = z.object({
  sourceNodeId: z.string().trim().min(1).max(180),
  targetNodeId: z.string().trim().min(1).max(180),
  researchAngle: z.string().trim().optional(),
}).passthrough();

function parseJsonObject(content: string) {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return JSON.parse(fenced?.[1] ?? trimmed) as unknown;
}

export function fallbackCandidatePairs(request: DiscoveryRequest) {
  const connected = new Set(request.graph.edges.map((edge) => connectionPairKey(edge.source, edge.target)));
  const degree = new Map(request.graph.nodes.map((node) => [node.id, 0]));
  request.graph.edges.forEach((edge) => {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
  });

  return request.graph.nodes.flatMap((source, sourceIndex) => request.graph.nodes.slice(sourceIndex + 1).map((target) => ({ source, target })))
    .filter(({ source, target }) => !connected.has(connectionPairKey(source.id, target.id)))
    .sort((left, right) => {
      const leftDiversity = left.source.type === left.target.type ? 0 : 4;
      const rightDiversity = right.source.type === right.target.type ? 0 : 4;
      const leftScore = leftDiversity - (degree.get(left.source.id) ?? 0) - (degree.get(left.target.id) ?? 0);
      const rightScore = rightDiversity - (degree.get(right.source.id) ?? 0) - (degree.get(right.target.id) ?? 0);
      return rightScore - leftScore;
    })
    .slice(0, 3)
    .map(({ source, target }) => ({
      sourceNodeId: source.id,
      targetNodeId: target.id,
      researchAngle: `Investigate a non-obvious mechanism, tension, or shared principle connecting ${source.label} with ${target.label}.`,
    }));
}

export function parseCandidateModelOutput(content: string, request: DiscoveryRequest) {
  if (content.length > 20_000) throw new Error("Candidate response exceeds size limit.");
  const envelope = candidateEnvelopeSchema.parse(parseJsonObject(content));
  const nodeIds = new Set(request.graph.nodes.map((node) => node.id));
  const labels = new Map(request.graph.nodes.map((node) => [node.id, node.label]));
  const existingPairs = new Set(request.graph.edges.map((edge) => connectionPairKey(edge.source, edge.target)));
  const seen = new Set<string>();
  const pairs: z.infer<typeof CandidatePairsSchema>["pairs"] = [];

  for (const rawPair of envelope.pairs) {
    const parsed = candidatePairInputSchema.safeParse(rawPair);
    if (!parsed.success) continue;
    const { sourceNodeId, targetNodeId } = parsed.data;
    const key = connectionPairKey(sourceNodeId, targetNodeId);
    if (sourceNodeId === targetNodeId || !nodeIds.has(sourceNodeId) || !nodeIds.has(targetNodeId) || existingPairs.has(key) || seen.has(key)) continue;
    const fallbackAngle = `Investigate the mechanism, evidence, tensions, and limits connecting ${labels.get(sourceNodeId)} with ${labels.get(targetNodeId)}.`;
    pairs.push({ sourceNodeId, targetNodeId, researchAngle: (parsed.data.researchAngle || fallbackAngle).slice(0, 240) });
    seen.add(key);
    if (pairs.length === 3) break;
  }

  // Invalid candidates are rejected individually. A structural fallback only
  // nominates unconnected pairs; Tavily and the evaluation model must still
  // find and validate evidence before anything is shown to the user.
  return CandidatePairsSchema.parse({ pairs: pairs.length > 0 ? pairs : fallbackCandidatePairs(request) }).pairs;
}

export const ModelDiscoverySchema = z.object({
  suggestions: z.array(z.object({
    sourceNodeId: identifier,
    targetNodeId: identifier,
    relationshipLabel: z.string().trim().min(1).max(100),
    explanation: z.string().trim().min(1).max(600),
    insight: z.string().trim().min(1).max(500),
    supportingSourceIds: z.array(identifier).max(4),
    evidenceStatus: z.enum(["supported", "mixed", "hypothesis"]),
    limitations: z.string().trim().min(1).max(500),
  }).strict()).max(3),
}).strict();

export const DiscoveryResultSchema = z.object({
  suggestions: z.array(ModelDiscoverySchema.shape.suggestions.element.extend({ id: z.string().min(1).max(240) })).max(3),
  sources: z.array(sourceSchema).max(6),
  notice: z.string().max(300).optional(),
}).strict();

export function validateDiscoveryModelOutput(content: string, sources: ResearchSource[], request: DiscoveryRequest, candidatePairs: { sourceNodeId: string; targetNodeId: string }[]) {
  if (content.length > 30_000) throw new Error("Model response exceeds size limit.");
  const model = ModelDiscoverySchema.parse(JSON.parse(content));
  const nodeIds = new Set(request.graph.nodes.map((node) => node.id));
  const existingPairs = new Set(request.graph.edges.map((edge) => connectionPairKey(edge.source, edge.target)));
  const candidateKeys = new Set(candidatePairs.map((pair) => connectionPairKey(pair.sourceNodeId, pair.targetNodeId)));
  const sourceIds = new Set(sources.map((source) => source.id));
  const acceptedPairs = new Set<string>();

  const suggestions = model.suggestions.map((suggestion, index) => {
    const pairKey = connectionPairKey(suggestion.sourceNodeId, suggestion.targetNodeId);
    if (suggestion.sourceNodeId === suggestion.targetNodeId || !nodeIds.has(suggestion.sourceNodeId) || !nodeIds.has(suggestion.targetNodeId)) throw new Error("Suggestion endpoints must be valid and distinct.");
    if (existingPairs.has(pairKey) || acceptedPairs.has(pairKey)) throw new Error("Suggestions cannot duplicate an existing or proposed connection.");
    if (!candidateKeys.has(pairKey)) throw new Error("The evaluated pair must come from the bounded candidate set.");
    if (suggestion.supportingSourceIds.some((id) => !sourceIds.has(id))) throw new Error("Suggestion citations must reference retrieved sources.");
    if (suggestion.evidenceStatus !== "hypothesis" && suggestion.supportingSourceIds.length === 0) throw new Error("Supported or mixed suggestions require a retrieved source.");
    acceptedPairs.add(pairKey);
    return { ...suggestion, id: `discovery-${index + 1}-${suggestion.sourceNodeId}-${suggestion.targetNodeId}` };
  });
  const referenced = new Set(suggestions.flatMap((suggestion) => suggestion.supportingSourceIds));
  return DiscoveryResultSchema.parse({
    suggestions,
    sources: sources.filter((source) => referenced.has(source.id)),
    notice: suggestions.length === 0 ? "No sufficiently meaningful new connection was supported by this limited search." : undefined,
  });
}
