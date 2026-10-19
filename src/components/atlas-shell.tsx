"use client";

import { AlertCircle, LoaderCircle, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Edge } from "@xyflow/react";
import { atlasTopics, getTopic } from "@/data/topics";
import { DetailPanel } from "@/components/detail-panel";
import { DiscoveryPanel } from "@/components/discovery-panel";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { researchGraphToTopic } from "@/lib/graph-adapter";
import { cloneSnapshot, createDiscoveryEdge, duplicateNode, hasConnectionBetween, removeNode, snapshotsEqual, updateNodeContent, type EditableNodeFields, type GraphSnapshot } from "@/lib/graph-editing";
import { mergeExpansionIntoTopic, mergeResearchExpansion, topicToResearchGraph } from "@/lib/graph-expansion";
import { clearCuratedCopy, loadActiveWorkspace, loadCuratedCopy, saveActiveWorkspace, saveCuratedCopy } from "@/lib/graph-persistence";
import { dismissDiscoverySuggestion, DiscoveryRequestSchema, DiscoveryResultSchema } from "@/lib/discovery-schema";
import { ExpansionRequestSchema, ExpansionResultSchema, ResearchGraphSchema, ResearchRequestSchema } from "@/lib/research-schema";
import { KnowledgeMap } from "@/components/knowledge-map";
import { TopicSidebar } from "@/components/topic-sidebar";
import { TopBar } from "@/components/top-bar";
import type { AtlasNode, AtlasTopic, ConnectionSuggestion, DiscoveryResult, ExpansionResult, ResearchGraph, ResearchSource, TopicId } from "@/types/atlas";
import { localizedTopicCopy } from "@/i18n/curated-content";
import { useLocale } from "@/i18n/locale-provider";

type ResearchApiResponse =
  | { ok: true; data: ResearchGraph }
  | { ok: false; error?: { message?: string } };

type ExpansionApiResponse =
  | { ok: true; data: ExpansionResult }
  | { ok: false; error?: { message?: string } };

type DiscoveryApiResponse =
  | { ok: true; data: DiscoveryResult }
  | { ok: false; error?: { message?: string } };

export function AtlasShell() {
  const { locale, t } = useLocale();
  const [topicId, setTopicId] = useState<TopicId>("economic-growth");
  const [curatedCopies, setCuratedCopies] = useState<Partial<Record<TopicId, AtlasTopic>>>({});
  const [researchGraph, setResearchGraph] = useState<ResearchGraph | null>(null);
  const [researchTopic, setResearchTopic] = useState<AtlasTopic | null>(null);
  const [originalQuestion, setOriginalQuestion] = useState("");
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const activeExpansion = useRef<AbortController | null>(null);
  const activeDiscovery = useRef<AbortController | null>(null);
  const mapSnapshot = useRef<{ nodes: AtlasNode[]; edges: Edge[] } | null>(null);
  const [expandingNodeId, setExpandingNodeId] = useState<string | null>(null);
  const [expansionError, setExpansionError] = useState<string | null>(null);
  const [expansionNotice, setExpansionNotice] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [history, setHistory] = useState<{ past: GraphSnapshot[]; future: GraphSnapshot[] }>({ past: [], future: [] });
  const [storageReady, setStorageReady] = useState(false);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [discoveryResult, setDiscoveryResult] = useState<DiscoveryResult | null>(null);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string | null>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  useEffect(() => () => {
    activeRequest.current?.abort();
    activeExpansion.current?.abort();
    activeDiscovery.current?.abort();
  }, []);

  const cancelDiscovery = () => {
    activeDiscovery.current?.abort();
    activeDiscovery.current = null;
    setIsDiscovering(false);
  };

  const resetDiscovery = () => {
    cancelDiscovery();
    setDiscoveryOpen(false);
    setDiscoveryResult(null);
    setSelectedSuggestionId(null);
    setDiscoveryError(null);
  };

  const cancelExpansion = () => {
    activeExpansion.current?.abort();
    activeExpansion.current = null;
    setExpandingNodeId(null);
  };

  const cancelResearch = () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setIsLoading(false);
    cancelExpansion();
    cancelDiscovery();
  };
  const curatedTopic = curatedCopies[topicId] ?? getTopic(topicId);
  const topic = researchTopic ?? curatedTopic;
  const topicCopy = localizedTopicCopy(topic, locale);
  const [selectedNodeId, setSelectedNodeId] = useState(curatedTopic.nodes[0].id);
  const selectedNode = topic.nodes.find((node) => node.id === selectedNodeId) ?? topic.nodes[0];
  const discoveryPreview = discoveryResult?.suggestions.find((suggestion) => suggestion.id === selectedSuggestionId) ?? null;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = loadActiveWorkspace();
      if (saved) {
        setTopicId(saved.topicId);
        setOriginalQuestion(saved.originalQuestion);
        if (saved.mode === "research") {
          setResearchTopic(saved.topic);
          setResearchGraph(topicToResearchGraph(saved.topic));
        } else {
          setCuratedCopies({ [saved.topicId]: saved.topic });
        }
        setSelectedNodeId(saved.topic.nodes[0].id);
        mapSnapshot.current = { nodes: saved.topic.nodes, edges: saved.topic.edges };
      }
      setStorageReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    const mode = researchTopic ? "research" : "curated";
    saveActiveWorkspace({ mode, topicId, originalQuestion, topic });
    if (mode === "curated") saveCuratedCopy(topicId, topic);
  }, [originalQuestion, researchTopic, storageReady, topic, topicId]);

  const applySnapshot = useCallback((snapshot: GraphSnapshot, addedSources: ResearchSource[] = []) => {
    const nextSelectedNodeId = snapshot.nodes.some((node) => node.id === selectedNodeId) ? selectedNodeId : snapshot.nodes[0].id;
    const nodes = snapshot.nodes.map((node) => ({ ...node, data: { ...node.data, selected: node.id === nextSelectedNodeId } }));
    const sourceIds = new Set((topic.sources ?? []).map((source) => source.id));
    const nextTopic = { ...topic, nodes, edges: snapshot.edges, sources: [...(topic.sources ?? []), ...addedSources.filter((source) => !sourceIds.has(source.id))] };
    mapSnapshot.current = { nodes, edges: snapshot.edges };
    if (nextSelectedNodeId !== selectedNodeId) setSelectedNodeId(nextSelectedNodeId);
    if (researchTopic) {
      setResearchTopic(nextTopic);
      setResearchGraph(topicToResearchGraph(nextTopic));
    } else {
      setCuratedCopies((current) => ({ ...current, [topicId]: nextTopic }));
    }
  }, [researchTopic, selectedNodeId, topic, topicId]);

  const commitGraph = useCallback((nodes: AtlasNode[], edges: Edge[], addedSources: ResearchSource[] = []) => {
    const current = { nodes: topic.nodes, edges: topic.edges };
    const next = { nodes, edges };
    if (snapshotsEqual(current, next)) return;
    setHistory((value) => ({ past: [...value.past.slice(-49), cloneSnapshot(current)], future: [] }));
    applySnapshot(next, addedSources);
  }, [applySnapshot, topic.edges, topic.nodes]);

  const undo = useCallback(() => {
    const previous = history.past[history.past.length - 1];
    if (!previous) return;
    const current = cloneSnapshot({ nodes: topic.nodes, edges: topic.edges });
    setHistory((value) => ({ past: value.past.slice(0, -1), future: [current, ...value.future].slice(0, 50) }));
    applySnapshot(previous);
    setIsEditing(false);
  }, [applySnapshot, history.past, topic.edges, topic.nodes]);

  const redo = useCallback(() => {
    const next = history.future[0];
    if (!next) return;
    const current = cloneSnapshot({ nodes: topic.nodes, edges: topic.edges });
    setHistory((value) => ({ past: [...value.past, current].slice(-50), future: value.future.slice(1) }));
    applySnapshot(next);
    setIsEditing(false);
  }, [applySnapshot, history.future, topic.edges, topic.nodes]);

  const handleTopicChange = (id: TopicId) => {
    cancelResearch();
    resetDiscovery();
    const stored = loadCuratedCopy(id);
    const nextTopic = stored ?? curatedCopies[id] ?? getTopic(id);
    if (stored) setCuratedCopies((current) => ({ ...current, [id]: stored }));
    setTopicId(id);
    setResearchGraph(null);
    setResearchTopic(null);
    setOriginalQuestion("");
    setResearchError(null);
    setExpansionError(null);
    setExpansionNotice(null);
    setIsEditing(false);
    setHistory({ past: [], future: [] });
    mapSnapshot.current = null;
    setSelectedNodeId(nextTopic.nodes[0].id);
  };

  const returnToTopics = () => {
    cancelResearch();
    resetDiscovery();
    setResearchGraph(null);
    setResearchTopic(null);
    setOriginalQuestion("");
    setResearchError(null);
    setExpansionError(null);
    setExpansionNotice(null);
    mapSnapshot.current = null;
    const nextTopic = loadCuratedCopy(topicId) ?? curatedCopies[topicId] ?? getTopic(topicId);
    if (nextTopic !== getTopic(topicId)) setCuratedCopies((current) => ({ ...current, [topicId]: nextTopic }));
    setSelectedNodeId(nextTopic.nodes[0].id);
    setIsEditing(false);
    setHistory({ past: [], future: [] });
  };

  const researchQuestion = async () => {
    if (activeRequest.current || activeExpansion.current || activeDiscovery.current) return;
    const input = ResearchRequestSchema.safeParse({ question });
    if (!input.success) {
      setResearchError(input.error.issues[0].message);
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45_000);
    setIsLoading(true);
    setResearchError(null);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
        signal: controller.signal,
      });
      const payload = await response.json() as ResearchApiResponse;

      if (!response.ok || !payload.ok) {
        throw new Error(!payload.ok ? payload.error?.message ?? "Research could not be completed. Please try again." : "Research could not be completed. Please try again.");
      }

      const validated = ResearchGraphSchema.safeParse(payload.data);
      if (!validated.success) throw new Error("The server returned an invalid map. Please retry.");
      const graph = validated.data;
      if (activeRequest.current !== controller) return;
      const nextTopic = researchGraphToTopic(graph);
      setResearchGraph(graph);
      setResearchTopic(nextTopic);
      setOriginalQuestion(input.data.question);
      mapSnapshot.current = { nodes: nextTopic.nodes, edges: nextTopic.edges };
      setRevision((value) => value + 1);
      setSelectedNodeId(nextTopic.nodes.find((node) => node.data.kind === "question")?.id ?? nextTopic.nodes[0].id);
      setIsEditing(false);
      setHistory({ past: [], future: [] });
      resetDiscovery();
    } catch (error) {
      if (activeRequest.current !== controller) return;
      setResearchError(controller.signal.aborted ? "Research timed out. Please retry." : error instanceof Error && !(error instanceof SyntaxError) ? error.message : "The server returned an unreadable response. Please retry.");
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setIsLoading(false);
      }
    }
  };

  const selectNode = (nodeId: string) => {
    if (nodeId !== selectedNodeId) setIsEditing(false);
    setSelectedNodeId(nodeId);
    setExpansionError(null);
    setExpansionNotice(null);
  };

  const saveNodeEdit = (fields: EditableNodeFields) => {
    const nodes = topic.nodes.map((node) => node.id === selectedNode.id ? updateNodeContent(node, fields) : node);
    commitGraph(nodes, topic.edges);
    setIsEditing(false);
  };

  const duplicateSelectedNode = () => {
    const copy = duplicateNode(selectedNode);
    commitGraph([...topic.nodes, copy], topic.edges);
    setSelectedNodeId(copy.id);
    setIsEditing(false);
  };

  const deleteSelectedNode = () => {
    if (topic.nodes.length <= 1) return;
    const next = removeNode({ nodes: topic.nodes, edges: topic.edges }, selectedNode.id);
    commitGraph(next.nodes, next.edges);
    setSelectedNodeId(next.nodes[0].id);
    setIsEditing(false);
  };

  const restoreCuratedTopic = () => {
    if (researchTopic) return;
    const original = getTopic(topicId);
    clearCuratedCopy(topicId);
    commitGraph(original.nodes.map((node) => ({ ...node, data: { ...node.data } })), original.edges.map((edge) => ({ ...edge })));
    setSelectedNodeId(original.nodes[0].id);
    setIsEditing(false);
  };

  const runDiscovery = async (focus?: { sourceNodeId: string; targetNodeId: string }) => {
    if (activeDiscovery.current || activeRequest.current || activeExpansion.current) return;
    const graph = topicToResearchGraph(topic);
    const baseQuestion = originalQuestion || graph.nodes.find((node) => node.type === "question")?.label || graph.title;
    const requestData = DiscoveryRequestSchema.safeParse({
      question: baseQuestion,
      graph: {
        title: graph.title,
        summary: graph.summary,
        nodes: graph.nodes.map(({ id, label, type, summary }) => ({ id, label, type, summary })),
        edges: graph.edges,
      },
      ...(focus ? { focus } : {}),
    });
    setDiscoveryOpen(true);
    setIsEditing(false);
    if (!requestData.success) {
      setDiscoveryError(requestData.error.issues[0]?.message ?? "This map cannot be prepared for discovery.");
      return;
    }

    const controller = new AbortController();
    activeDiscovery.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45_000);
    setIsDiscovering(true);
    setDiscoveryError(null);
    setSelectedSuggestionId(null);
    try {
      const response = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData.data),
        signal: controller.signal,
      });
      const payload = await response.json() as DiscoveryApiResponse;
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error?.message ?? "Connections could not be discovered. Please retry." : "Connections could not be discovered. Please retry.");
      const validated = DiscoveryResultSchema.safeParse(payload.data);
      if (!validated.success) throw new Error("The server returned invalid connection suggestions. Please retry.");
      if (activeDiscovery.current !== controller) return;
      setDiscoveryResult(validated.data);
      setSelectedSuggestionId(validated.data.suggestions[0]?.id ?? null);
    } catch (error) {
      if (activeDiscovery.current !== controller) return;
      setDiscoveryError(controller.signal.aborted ? "Connection discovery timed out. Please retry." : error instanceof Error && !(error instanceof SyntaxError) ? error.message : "The server returned an unreadable discovery response.");
    } finally {
      clearTimeout(timeout);
      if (activeDiscovery.current === controller) {
        activeDiscovery.current = null;
        setIsDiscovering(false);
      }
    }
  };

  const openDiscovery = () => {
    setDiscoveryOpen(true);
    setIsEditing(false);
    if (!isDiscovering) void runDiscovery();
  };

  const dismissSuggestion = (suggestionId: string) => {
    setDiscoveryResult((current) => {
      if (!current) return current;
      return dismissDiscoverySuggestion(current, suggestionId);
    });
    if (selectedSuggestionId === suggestionId) setSelectedSuggestionId(null);
  };

  const acceptSuggestion = (suggestion: ConnectionSuggestion) => {
    const nodeIds = new Set(topic.nodes.map((node) => node.id));
    if (!nodeIds.has(suggestion.sourceNodeId) || !nodeIds.has(suggestion.targetNodeId)) {
      setDiscoveryError("One of these nodes no longer exists. Run discovery again.");
      return;
    }
    if (hasConnectionBetween(topic.edges, suggestion.sourceNodeId, suggestion.targetNodeId)) {
      setDiscoveryError("These nodes are already connected. The suggestion was not added.");
      return;
    }
    const edge = createDiscoveryEdge(suggestion, topic.edges.length);
    const referencedSources = (discoveryResult?.sources ?? []).filter((source) => suggestion.supportingSourceIds.includes(source.id));
    commitGraph(topic.nodes, [...topic.edges, edge], referencedSources);
    dismissSuggestion(suggestion.id);
  };

  const exploreSuggestion = (suggestion: ConnectionSuggestion) => {
    void runDiscovery({ sourceNodeId: suggestion.sourceNodeId, targetNodeId: suggestion.targetNodeId });
  };

  const expandSelectedNode = async () => {
    if (activeExpansion.current || activeRequest.current || activeDiscovery.current) return;
    const baseGraph = researchGraph ?? topicToResearchGraph(topic);
    const baseTopic = researchTopic ?? topic;
    const baseQuestion = originalQuestion || baseGraph.nodes.find((node) => node.type === "question")?.label || baseGraph.title;
    if (baseGraph.nodes.length > 27 || baseGraph.edges.length > 54) {
      setExpansionError("This map has reached its current expansion limit.");
      return;
    }
    const parent = baseGraph.nodes.find((node) => node.id === selectedNode.id);
    if (!parent) {
      setExpansionError("This node cannot be expanded because it is no longer part of the research graph.");
      return;
    }
    const requestData = ExpansionRequestSchema.safeParse({
      question: baseQuestion,
      selectedNode: parent,
      graph: {
        title: baseGraph.title,
        summary: baseGraph.summary,
        nodes: baseGraph.nodes.map(({ id, label, type, summary }) => ({ id, label, type, summary })),
        edges: baseGraph.edges,
      },
    });
    if (!requestData.success) {
      setExpansionError(requestData.error.issues[0]?.message ?? "This branch could not be prepared.");
      return;
    }

    const controller = new AbortController();
    activeExpansion.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45_000);
    setExpandingNodeId(parent.id);
    setExpansionError(null);
    setExpansionNotice(null);
    try {
      const response = await fetch("/api/expand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData.data),
        signal: controller.signal,
      });
      const payload = await response.json() as ExpansionApiResponse;
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error?.message ?? "This node could not be expanded. Please retry." : "This node could not be expanded. Please retry.");
      const validated = ExpansionResultSchema.safeParse(payload.data);
      if (!validated.success) throw new Error("The server returned an invalid branch. Please retry.");
      if (activeExpansion.current !== controller) return;

      const merged = mergeResearchExpansion(baseGraph, validated.data);
      const snapshot = mapSnapshot.current ?? { nodes: baseTopic.nodes, edges: baseTopic.edges };
      const nextTopic = mergeExpansionIntoTopic(baseTopic, merged.graph, merged.addedNodeIds, merged.addedEdgeIds, parent.id, snapshot.nodes, snapshot.edges);
      const nextSelectedNodeId = merged.addedNodeIds[0] ?? selectedNodeId;
      const selectedTopic = {
        ...nextTopic,
        nodes: nextTopic.nodes.map((node) => ({ ...node, data: { ...node.data, selected: node.id === nextSelectedNodeId } })),
      };
      setResearchGraph(merged.graph);
      setResearchTopic(selectedTopic);
      setOriginalQuestion(baseQuestion);
      mapSnapshot.current = { nodes: selectedTopic.nodes, edges: selectedTopic.edges };
      setIsEditing(false);
      if (merged.addedNodeIds.length > 0) {
        setSelectedNodeId(nextSelectedNodeId);
        setExpansionNotice(locale === "zh" ? `已向这个分支添加 ${merged.addedNodeIds.length} 个新概念。` : `${merged.addedNodeIds.length} new concept${merged.addedNodeIds.length === 1 ? "" : "s"} added to this branch.`);
      } else if (merged.addedEdgeIds.length > 0) {
        setExpansionNotice(locale === "zh" ? "没有添加重复节点；新关系已连接到现有概念。" : "No duplicate nodes were added; new relationships were connected to existing concepts.");
      } else {
        setExpansionNotice(locale === "zh" ? "没有发现明确的新分支。现有概念已保留，未产生重复。" : "No distinct new branch was found. Existing concepts were preserved without duplication.");
      }
    } catch (error) {
      if (activeExpansion.current !== controller) return;
      setExpansionError(controller.signal.aborted ? "Node expansion timed out. Please retry." : error instanceof Error && !(error instanceof SyntaxError) ? error.message : "The server returned an unreadable branch. Please retry.");
    } finally {
      clearTimeout(timeout);
      if (activeExpansion.current === controller) {
        activeExpansion.current = null;
        setExpandingNodeId(null);
      }
    }
  };

  return (
    <main className="atlas-main flex min-h-screen flex-col text-slate-100">
      <TopBar
        isLoading={isLoading}
        isResearchActive={Boolean(researchGraph)}
        onQuestionChange={setQuestion}
        onFeedback={() => setFeedbackOpen(true)}
        onReturnToTopics={returnToTopics}
        onSubmit={researchQuestion}
        question={question}
      />
      <section className="atlas-hero px-5 py-4 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: topic.accent }}>{topicCopy.eyebrow}</p>
        <div className="mt-1 flex items-end justify-between gap-6">
          <div className="min-w-0 flex-1">
            <h1 className="atlas-topic-title font-serif text-white" title={topicCopy.title}>{topicCopy.title}</h1>
            <p aria-label={locale === "zh" ? "研究概览" : "Research overview"} role="region" tabIndex={0} className="atlas-topic-summary mt-1.5 text-sm leading-6 text-slate-300">{topicCopy.description}</p>
          </div>
          <span className="hidden rounded-full border border-white/12 bg-white/7 px-3 py-1.5 text-xs text-slate-200 shadow-sm md:block">
            {topic.isResearch ? `${topic.sources?.length ?? 0} ${t("retrievedSources")}` : t("connectedIdeas")}
          </span>
        </div>
        {topic.isResearch && <p className="mt-2 text-xs text-slate-400">{t("aiSynthesisNotice")}</p>}
        {isLoading && (
          <div aria-live="polite" className="atlas-research-status mt-3">
            <LoaderCircle className="animate-spin" size={15} />
            {t("searchingMap")}
          </div>
        )}
        {researchError && (
          <div className="atlas-research-error mt-3" role="alert">
            <AlertCircle size={16} />
            <span>{researchError}</span>
            <button disabled={isLoading} onClick={researchQuestion} type="button"><RotateCcw size={14} /> {t("retry")}</button>
          </div>
        )}
        {researchError && <p className="mt-2 text-xs text-slate-400">{t("failedMapPreserved")}</p>}
      </section>
      <div className="atlas-workspace">
        <TopicSidebar activeTopicId={topicId} isResearchActive={Boolean(researchGraph)} onSelect={handleTopicChange} topics={atlasTopics} />
        <KnowledgeMap
          key={topic.id + revision}
          atlasTitle={topicCopy.title}
          canRedo={history.future.length > 0}
          canUndo={history.past.length > 0}
          discoveryPreview={discoveryPreview}
          isDiscovering={isDiscovering}
          onDiscover={openDiscovery}
          onGraphCommit={commitGraph}
          onNodeSelect={selectNode}
          onRedo={redo}
          onRequestEdit={() => setIsEditing(true)}
          onRestoreTopic={restoreCuratedTopic}
          onUndo={undo}
          originalQuestion={originalQuestion || topicCopy.title}
          selectedNodeId={selectedNodeId}
          topic={topic}
        />
        {discoveryOpen ? <DiscoveryPanel
          error={discoveryError}
          isLoading={isDiscovering}
          onAccept={acceptSuggestion}
          onClose={() => { setDiscoveryOpen(false); setSelectedSuggestionId(null); }}
          onDismiss={dismissSuggestion}
          onExplore={exploreSuggestion}
          onRefresh={() => void runDiscovery()}
          onSelect={setSelectedSuggestionId}
          result={discoveryResult}
          selectedSuggestionId={selectedSuggestionId}
          topic={topic}
        /> : <DetailPanel
          key={`${selectedNode.id}-${isEditing ? "editing" : "viewing"}`}
          canExpand={Boolean(!isLoading && (!researchGraph || (researchGraph.nodes.length <= 27 && researchGraph.edges.length <= 54)))}
          expansionError={expansionError}
          expansionNotice={expansionNotice}
          isExpanding={Boolean(expandingNodeId)}
          isEditing={isEditing}
          node={selectedNode}
          onBeginEdit={() => setIsEditing(true)}
          onCancelEdit={() => setIsEditing(false)}
          onDelete={deleteSelectedNode}
          onDuplicate={duplicateSelectedNode}
          onExpand={expandSelectedNode}
          onSaveEdit={saveNodeEdit}
          topic={topic}
        />}
      </div>
      <FeedbackDialog isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </main>
  );
}
