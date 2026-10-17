import { z } from "zod";
import type { ExpansionRequest, ResearchSource } from "@/types/atlas";

const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/i, "Use a short identifier with letters, numbers, and hyphens.");
const httpUrl = z.string().max(2_048).url().refine((url) => /^https?:\/\//i.test(url), "URL must use HTTP or HTTPS.");

export const ResearchRequestSchema = z.object({
  question: z.string().trim().min(2, "Ask a research question with at least 2 letters or numbers.").max(500, "Keep questions under 500 characters.").regex(/[\p{L}\p{N}]/u, "Enter a meaningful research question."),
}).strict();

export const ResearchSourceSchema = z.object({
  id: identifier,
  title: z.string().trim().min(1).max(180),
  url: httpUrl,
  domain: z.string().trim().min(1).max(120),
  snippet: z.string().trim().min(1).max(900),
}).strict();

export const ResearchNodeSchema = z.object({
  id: identifier,
  label: z.string().trim().min(1).max(100),
  type: z.enum(["question", "concept", "evidence", "debate"]),
  summary: z.string().trim().min(1).max(300),
  explanation: z.string().trim().min(1).max(1_200),
  evidenceStatus: z.enum(["retrieved", "synthesis", "unverified"]),
  sourceIds: z.array(identifier).max(4),
}).strict();

export const ResearchEdgeSchema = z.object({
  id: identifier,
  source: identifier,
  target: identifier,
  relationship: z.string().trim().min(1).max(100),
}).strict();

const graphShape = z.object({
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(600),
  nodes: z.array(ResearchNodeSchema).min(3).max(8),
  edges: z.array(ResearchEdgeSchema).min(2).max(12),
}).strict();

export const ModelKnowledgeGraphSchema = graphShape.superRefine((graph, context) => {
  const nodeIds = new Set<string>();
  const hasQuestion = graph.nodes.filter((node) => node.type === "question").length === 1;

  if (!hasQuestion) {
    context.addIssue({ code: "custom", path: ["nodes"], message: "A knowledge graph needs one central question node." });
  }

  graph.nodes.forEach((node, index) => {
    if (nodeIds.has(node.id)) {
      context.addIssue({ code: "custom", path: ["nodes", index, "id"], message: "Node IDs must be unique." });
    }
    nodeIds.add(node.id);

    if (node.type === "evidence" && (node.sourceIds.length === 0 || node.evidenceStatus !== "retrieved")) {
      context.addIssue({ code: "custom", path: ["nodes", index], message: "Evidence nodes must cite retrieved support." });
    }

    if (node.evidenceStatus === "retrieved" && node.sourceIds.length === 0) {
      context.addIssue({ code: "custom", path: ["nodes", index, "sourceIds"], message: "Retrieved claims require a source reference." });
    }
    if (node.evidenceStatus === "unverified" && node.sourceIds.length > 0) {
      context.addIssue({ code: "custom", path: ["nodes", index, "sourceIds"], message: "Unverified claims cannot cite a source." });
    }
  });

  const edgeIds = new Set<string>();
  graph.edges.forEach((edge, index) => {
    if (edgeIds.has(edge.id)) {
      context.addIssue({ code: "custom", path: ["edges", index, "id"], message: "Edge IDs must be unique." });
    }
    edgeIds.add(edge.id);
    if (edge.source === edge.target) {
      context.addIssue({ code: "custom", path: ["edges", index], message: "An edge cannot connect a node to itself." });
    }
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      context.addIssue({ code: "custom", path: ["edges", index], message: "Every edge endpoint must reference a node." });
    }
  });
  const reached = new Set([graph.nodes[0].id]);
  for (let pass = 0; pass < graph.nodes.length; pass++) {
    for (const edge of graph.edges) {
      if (reached.has(edge.source) || reached.has(edge.target)) {
        reached.add(edge.source);
        reached.add(edge.target);
      }
    }
  }
  if (graph.nodes.some((node) => !reached.has(node.id))) {
    context.addIssue({ code: "custom", path: ["edges"], message: "All nodes must be connected to the map." });
  }
});

export const ResearchGraphSchema = graphShape.extend({
  sources: z.array(ResearchSourceSchema).min(1).max(5),
}).superRefine((graph, context) => {
  const modelData = { title: graph.title, summary: graph.summary, nodes: graph.nodes, edges: graph.edges };
  const modelValidation = ModelKnowledgeGraphSchema.safeParse(modelData);
  if (!modelValidation.success) {
    modelValidation.error.issues.forEach((issue) => context.addIssue({ code: "custom", path: issue.path, message: issue.message }));
  }

  const sourceIds = new Set<string>();
  graph.sources.forEach((source, index) => {
    if (sourceIds.has(source.id)) {
      context.addIssue({ code: "custom", path: ["sources", index, "id"], message: "Source IDs must be unique." });
    }
    sourceIds.add(source.id);
  });

  graph.nodes.forEach((node, nodeIndex) => {
    node.sourceIds.forEach((sourceId, sourceIndex) => {
      if (!sourceIds.has(sourceId)) {
        context.addIssue({ code: "custom", path: ["nodes", nodeIndex, "sourceIds", sourceIndex], message: "Node source references must exist." });
      }
    });
  });
});

const ExpansionContextNodeSchema = ResearchNodeSchema.pick({
  id: true,
  label: true,
  type: true,
  summary: true,
});

const ExpansionContextSchema = z.object({
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(600),
  nodes: z.array(ExpansionContextNodeSchema).min(3).max(32),
  edges: z.array(ResearchEdgeSchema).max(64),
}).strict();

export const ExpansionRequestSchema = z.object({
  question: ResearchRequestSchema.shape.question,
  selectedNode: ResearchNodeSchema,
  graph: ExpansionContextSchema,
}).strict().superRefine((request, context) => {
  const ids = new Set<string>();
  request.graph.nodes.forEach((node, index) => {
    if (ids.has(node.id)) context.addIssue({ code: "custom", path: ["graph", "nodes", index, "id"], message: "Existing node IDs must be unique." });
    ids.add(node.id);
  });
  if (!ids.has(request.selectedNode.id)) {
    context.addIssue({ code: "custom", path: ["selectedNode", "id"], message: "The selected node must exist in the graph." });
  }
  request.graph.edges.forEach((edge, index) => {
    if (!ids.has(edge.source) || !ids.has(edge.target)) {
      context.addIssue({ code: "custom", path: ["graph", "edges", index], message: "Existing edge endpoints must reference existing nodes." });
    }
  });
});

const ExpansionNodeSchema = ResearchNodeSchema.extend({
  type: z.enum(["concept", "evidence", "debate"]),
});

export const ModelExpansionSchema = z.object({
  nodes: z.array(ExpansionNodeSchema).min(3).max(5),
  edges: z.array(ResearchEdgeSchema).min(3).max(10),
}).strict();

export const ExpansionResultSchema = z.object({
  nodes: z.array(ExpansionNodeSchema).max(5),
  edges: z.array(ResearchEdgeSchema).max(10),
  sources: z.array(ResearchSourceSchema).min(1).max(4),
}).strict();

export function parseExpansionModelOutput(content: string, sources: ResearchSource[], request: ExpansionRequest) {
  if (content.length > 30_000) throw new Error("Model response exceeds size limit.");
  const model = ModelExpansionSchema.parse(JSON.parse(content));
  const existingNodeIds = new Set(request.graph.nodes.map((node) => node.id));
  const allNodeIds = new Set(existingNodeIds);
  const modelNodeIds = new Set<string>();
  const sourceIds = new Set(sources.map((source) => source.id));

  model.nodes.forEach((node) => {
    if (allNodeIds.has(node.id) || modelNodeIds.has(node.id)) throw new Error("Expansion node IDs must be new and unique.");
    modelNodeIds.add(node.id);
    allNodeIds.add(node.id);
    if (node.type === "evidence" && (node.evidenceStatus !== "retrieved" || node.sourceIds.length === 0)) throw new Error("Evidence nodes require retrieved support.");
    if (node.evidenceStatus === "retrieved" && node.sourceIds.length === 0) throw new Error("Retrieved claims require citations.");
    if (node.evidenceStatus === "unverified" && node.sourceIds.length > 0) throw new Error("Unverified claims cannot cite sources.");
    if (node.sourceIds.some((sourceId) => !sourceIds.has(sourceId))) throw new Error("Expansion citations must reference retrieved sources.");
  });

  const existingEdgeIds = new Set(request.graph.edges.map((edge) => edge.id));
  const modelEdgeIds = new Set<string>();
  const connectedNewNodes = new Set<string>();
  let connectsSelectedNode = false;
  model.edges.forEach((edge) => {
    if (existingEdgeIds.has(edge.id) || modelEdgeIds.has(edge.id)) throw new Error("Expansion edge IDs must be new and unique.");
    modelEdgeIds.add(edge.id);
    if (edge.source === edge.target || !allNodeIds.has(edge.source) || !allNodeIds.has(edge.target)) throw new Error("Expansion edge endpoints must be valid and distinct.");
    if (modelNodeIds.has(edge.source)) connectedNewNodes.add(edge.source);
    if (modelNodeIds.has(edge.target)) connectedNewNodes.add(edge.target);
    if (edge.source === request.selectedNode.id || edge.target === request.selectedNode.id) connectsSelectedNode = true;
  });
  if (connectedNewNodes.size !== model.nodes.length) throw new Error("Every expansion node must be connected.");
  if (!connectsSelectedNode) throw new Error("The expansion must connect to the selected node.");

  return ExpansionResultSchema.parse({ ...model, sources });
}

// Sources are injected from Tavily, never accepted from the model.
export function parseModelOutput(content: string, sources: z.infer<typeof ResearchSourceSchema>[]) {
  if (content.length > 40_000) throw new Error("Model response exceeds size limit.");
  const model = ModelKnowledgeGraphSchema.parse(JSON.parse(content));
  return ResearchGraphSchema.parse({ ...model, sources });
}
