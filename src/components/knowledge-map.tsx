"use client";

import { Background, ConnectionMode, Controls, Handle, MiniMap, Position, ReactFlow, ReactFlowProvider, getNodesBounds, useEdgesState, useNodesState, useReactFlow, type Connection, type Edge, type NodeProps } from "@xyflow/react";
import { Copy, Maximize2, Pencil, RotateCcw, Trash2, ZoomIn } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { EdgeEditor, GraphEditingToolbar } from "@/components/graph-editing-toolbar";
import { KnowledgeEdge } from "@/components/knowledge-edge";
import { MapExportDialog, type ExportBackground, type ExportScale, type ExportStatus } from "@/components/map-export-dialog";
import { canConnect, createDiscoveryPreviewEdge, createManualEdge, createManualNode, duplicateNode, removeNode, updateEdgeRelationship } from "@/lib/graph-editing";
import { facingHandles } from "@/lib/graph-routing";
import type { AtlasNode, AtlasTopic, ConnectionSuggestion, NodeKind } from "@/types/atlas";
import { localizedNodeCopy } from "@/i18n/curated-content";
import { useLocale } from "@/i18n/locale-provider";
import { calculatePngExportLayout, createMapExportDocument, sanitizeExportFilename } from "@/lib/map-export";

type KnowledgeMapProps = {
  topic: AtlasTopic;
  atlasTitle: string;
  originalQuestion: string;
  selectedNodeId: string;
  canRedo: boolean;
  canUndo: boolean;
  discoveryPreview: ConnectionSuggestion | null;
  isDiscovering: boolean;
  onGraphCommit: (nodes: AtlasNode[], edges: Edge[]) => void;
  onDiscover: () => void;
  onNodeSelect: (nodeId: string) => void;
  onRedo: () => void;
  onRequestEdit: () => void;
  onRestoreTopic: () => void;
  onUndo: () => void;
};

function cloneNodes(topic: AtlasTopic, selectedNodeId: string): AtlasNode[] {
  return topic.nodes.map((node) => ({ ...node, position: { ...node.position }, data: { ...node.data, selected: node.id === selectedNodeId } }));
}

function AtlasNodeCard({ data, id }: NodeProps<AtlasNode>) {
  const { locale, t } = useLocale();
  const copy = localizedNodeCopy(id, data, locale);
  const provenance = data.origin === "user" ? t("user") : data.userEdited ? t("edited") : null;
  return (
    <>
      <Handle className="atlas-handle" id="top-target" position={Position.Top} style={{ left: "35%" }} type="target" />
      <Handle className="atlas-handle" id="top-source" position={Position.Top} style={{ left: "65%" }} type="source" />
      <Handle className="atlas-handle" id="right-target" position={Position.Right} style={{ top: "35%" }} type="target" />
      <Handle className="atlas-handle" id="right-source" position={Position.Right} style={{ top: "65%" }} type="source" />
      <Handle className="atlas-handle" id="bottom-target" position={Position.Bottom} style={{ left: "35%" }} type="target" />
      <Handle className="atlas-handle" id="bottom-source" position={Position.Bottom} style={{ left: "65%" }} type="source" />
      <Handle className="atlas-handle" id="left-target" position={Position.Left} style={{ top: "35%" }} type="target" />
      <Handle className="atlas-handle" id="left-source" position={Position.Left} style={{ top: "65%" }} type="source" />
      <article className={`atlas-node ${data.selected ? "atlas-node--selected" : ""} ${data.isNew ? "atlas-node--entering" : ""} ${data.origin === "user" ? "atlas-node--user" : ""} ${data.discoveryHighlight ? `atlas-node--discovery-${data.discoveryHighlight}` : ""}`}>
        <div className="flex items-center justify-between gap-2"><span className="atlas-node__kind">{t(data.kind)}</span>{provenance && <span className="atlas-node__origin">{provenance}</span>}</div>
        <h3>{copy.title}</h3>
        <p>{copy.summary}</p>
      </article>
    </>
  );
}

const nodeTypes = { knowledge: AtlasNodeCard };
const edgeTypes = { knowledge: KnowledgeEdge };

function CanvasControls({ onReset }: { onReset: () => void }) {
  const { fitView, zoomIn } = useReactFlow();
  const { t } = useLocale();
  return (
    <div className="atlas-map-controls absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-2xl p-1.5">
      <button aria-label={t("fitView")} className="canvas-control" onClick={() => fitView({ padding: 0.22, duration: 350 })} type="button"><Maximize2 size={15} /></button>
      <button aria-label={t("zoomIn")} className="canvas-control" onClick={() => zoomIn({ duration: 200 })} type="button"><ZoomIn size={16} /></button>
      <button aria-label={t("resetMovement")} className="canvas-control" onClick={onReset} title={t("resetMovement")} type="button"><RotateCcw size={15} /></button>
    </div>
  );
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function MapSurface(props: KnowledgeMapProps) {
  const { topic, selectedNodeId, onNodeSelect, onGraphCommit, onRedo, onRequestEdit, onUndo } = props;
  const [nodes, setNodes, onNodesChange] = useNodesState<AtlasNode>(cloneNodes(topic, selectedNodeId));
  const [edges, setEdges, onEdgesChange] = useEdgesState(topic.edges);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [draggingHandles, setDraggingHandles] = useState<Record<string, { sourceHandle: string; targetHandle: string }> | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportStatus>({ phase: "idle", message: "" });
  const surfaceRef = useRef<HTMLDivElement>(null);
  const { fitView, screenToFlowPosition } = useReactFlow();
  const { locale, t } = useLocale();

  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const selectedEdge = edges.find((edge) => edge.id === selectedEdgeId) ?? null;

  const displayedNodes = useMemo(() => nodes.map((node) => ({
    ...node,
    data: {
      ...node.data,
      discoveryHighlight: props.discoveryPreview?.sourceNodeId === node.id ? "source" as const : props.discoveryPreview?.targetNodeId === node.id ? "target" as const : undefined,
    },
  })), [nodes, props.discoveryPreview]);

  const displayedEdges = useMemo(() => {
    const previewEdge: Edge | null = props.discoveryPreview ? createDiscoveryPreviewEdge(props.discoveryPreview) : null;
    return [...edges, ...(previewEdge ? [previewEdge] : [])].map((edge) => {
    const interactionData = { ...edge.data, isDense: nodes.length > 8, isFocused: edge.source === selectedNodeId || edge.target === selectedNodeId };
    if (!edge.data?.autoRoute) return { ...edge, data: interactionData };
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    if (!source || !target) return { ...edge, data: interactionData };
    const handles = draggingHandles?.[edge.id] ?? facingHandles(source.position, target.position);
    return { ...edge, ...handles, data: { ...interactionData, isDragging: Boolean(draggingHandles) } };
    });
  }, [draggingHandles, edges, nodes, props.discoveryPreview, selectedNodeId]);

  useEffect(() => {
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, selected: node.id === selectedNodeId } })));
  }, [selectedNodeId, setNodes]);

  useEffect(() => {
    setNodes(cloneNodes(topic, selectedNodeId));
    setEdges(topic.edges.map((edge) => ({ ...edge })));
  }, [selectedNodeId, setEdges, setNodes, topic]);

  const commit = useCallback((nextNodes: AtlasNode[], nextEdges: Edge[]) => {
    setNodes(nextNodes);
    setEdges(nextEdges);
    onGraphCommit(nextNodes, nextEdges);
  }, [onGraphCommit, setEdges, setNodes]);

  const addNodeAt = useCallback((kind: NodeKind, position: { x: number; y: number }) => {
    const node = createManualNode(kind, position);
    commit([...nodes, node], edges);
    onNodeSelect(node.id);
    setSelectedEdgeId(null);
    requestAnimationFrame(onRequestEdit);
  }, [commit, edges, nodes, onNodeSelect, onRequestEdit]);

  const addNodeAtCenter = useCallback((kind: NodeKind) => {
    const bounds = surfaceRef.current?.getBoundingClientRect();
    const point = bounds ? { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const position = screenToFlowPosition(point);
    addNodeAt(kind, { x: position.x - 110, y: position.y - 74 });
  }, [addNodeAt, screenToFlowPosition]);

  const duplicateSelected = useCallback(() => {
    if (!selectedNode) return;
    const copy = duplicateNode(selectedNode);
    commit([...nodes, copy], edges);
    onNodeSelect(copy.id);
    setContextMenu(null);
  }, [commit, edges, nodes, onNodeSelect, selectedNode]);

  const deleteSelectedNode = useCallback(() => {
    if (!selectedNode || nodes.length <= 1) return;
    const next = removeNode({ nodes, edges }, selectedNode.id);
    commit(next.nodes, next.edges);
    onNodeSelect(next.nodes[0].id);
    setContextMenu(null);
  }, [commit, edges, nodes, onNodeSelect, selectedNode]);

  const deleteSelectedEdge = useCallback(() => {
    if (!selectedEdgeId) return;
    commit(nodes, edges.filter((edge) => edge.id !== selectedEdgeId));
    setSelectedEdgeId(null);
  }, [commit, edges, nodes, selectedEdgeId]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) onRedo(); else onUndo();
      } else if (modifier && event.key.toLowerCase() === "d") {
        event.preventDefault();
        duplicateSelected();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        if (selectedEdgeId) deleteSelectedEdge(); else deleteSelectedNode();
      } else if (event.key.toLowerCase() === "e" && selectedNode) {
        event.preventDefault();
        onRequestEdit();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [deleteSelectedEdge, deleteSelectedNode, duplicateSelected, onRedo, onRequestEdit, onUndo, selectedEdgeId, selectedNode]);

  const handleConnect = useCallback((connection: Connection) => {
    if (!canConnect(edges, connection.source, connection.target) || !connection.source || !connection.target) return;
    const edge = { ...createManualEdge(connection.source, connection.target, edges.length), sourceHandle: connection.sourceHandle, targetHandle: connection.targetHandle };
    commit(nodes, [...edges, edge]);
    setSelectedEdgeId(edge.id);
  }, [commit, edges, nodes]);

  const beginNodeDrag = useCallback(() => {
    const snapshot: Record<string, { sourceHandle: string; targetHandle: string }> = {};
    edges.forEach((edge) => {
      if (!edge.data?.autoRoute) return;
      const source = nodes.find((node) => node.id === edge.source);
      const target = nodes.find((node) => node.id === edge.target);
      if (source && target) snapshot[edge.id] = facingHandles(source.position, target.position);
    });
    setDraggingHandles(snapshot);
  }, [edges, nodes]);

  const handleSurfaceDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLElement) || !event.target.classList.contains("react-flow__pane")) return;
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    addNodeAt("note", { x: position.x - 110, y: position.y - 74 });
  };

  const download = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }, []);

  const exportJson = useCallback(() => {
    setExportStatus({ phase: "working", message: locale === "zh" ? "正在整理图谱数据…" : "Preparing graph data…" });
    try {
      const currentTopic = { ...topic, nodes, edges };
      const document = createMapExportDocument(currentTopic, props.originalQuestion, props.atlasTitle, locale);
      const blob = new Blob([`${JSON.stringify(document, null, 2)}\n`], { type: "application/json;charset=utf-8" });
      download(blob, `${sanitizeExportFilename(props.atlasTitle)}-knowledge-map.json`);
      setExportStatus({ phase: "success", message: locale === "zh" ? "JSON 已保存到本地。" : "JSON saved locally." });
    } catch {
      setExportStatus({ phase: "error", message: locale === "zh" ? "无法生成有效的 JSON，请检查图谱后重试。" : "A valid JSON file could not be created. Check the graph and retry." });
    }
  }, [download, edges, locale, nodes, props.atlasTitle, props.originalQuestion, topic]);

  const exportPng = useCallback(async ({ scale, background }: { scale: ExportScale; background: ExportBackground }) => {
    setExportStatus({ phase: "working", message: locale === "zh" ? "正在渲染完整地图…" : "Rendering the full map…" });
    try {
      if (nodes.length > 100 || edges.length > 250) throw new Error("graph-limit");
      const viewport = surfaceRef.current?.querySelector<HTMLElement>(".react-flow__viewport");
      if (!viewport) throw new Error("missing-viewport");
      await document.fonts.ready;

      const bounds = getNodesBounds(nodes);
      const layout = calculatePngExportLayout(bounds, scale);

      const { toPng } = await import("html-to-image");
      const backgroundColor = background === "light" ? "#edf4fa" : background === "dark" ? "#081522" : undefined;
      const dataUrl = await toPng(viewport, {
        width: layout.width,
        height: layout.height,
        pixelRatio: scale,
        cacheBust: true,
        skipAutoScale: false,
        ...(backgroundColor ? { backgroundColor } : {}),
        style: {
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: layout.transform,
          transformOrigin: "top left",
        },
        filter: (element) => !element.classList?.contains("atlas-handle") && !element.classList?.contains("react-flow__resize-control") && !element.classList?.contains("react-flow__nodesselection-rect"),
      });
      const blob = await fetch(dataUrl).then((response) => response.blob());
      download(blob, `${sanitizeExportFilename(props.atlasTitle)}-knowledge-map-${scale}x.png`);
      setExportStatus({ phase: "success", message: locale === "zh" ? `PNG 已以 ${scale}x 分辨率保存。` : `PNG saved at ${scale}x resolution.` });
    } catch (error) {
      const limited = error instanceof Error && (error.message === "image-limit" || error.message === "graph-limit");
      setExportStatus({ phase: "error", message: limited
        ? (locale === "zh" ? "地图尺寸过大，请选择较低分辨率后重试。" : "This map is too large at that resolution. Choose a lower resolution and retry.")
        : (locale === "zh" ? "浏览器无法渲染这张图片，请重试或改用 JSON 导出。" : "The browser could not render this image. Retry or export JSON instead.") });
    }
  }, [download, edges.length, locale, nodes, props.atlasTitle]);

  const openExport = useCallback(() => {
    setContextMenu(null);
    setSelectedEdgeId(null);
    setExportStatus({ phase: "idle", message: "" });
    setExportOpen(true);
  }, []);

  return (
    <div className="h-full w-full" onDoubleClick={handleSurfaceDoubleClick} ref={surfaceRef}>
      <ReactFlow
        defaultEdgeOptions={{ animated: false, style: { stroke: "#4d6b88", strokeWidth: 1.4 }, type: "smoothstep" }}
        connectionLineStyle={{ stroke: "#4789d8", strokeWidth: 1.8 }}
        connectionMode={ConnectionMode.Strict}
        connectionRadius={42}
        connectOnClick
        deleteKeyCode={null}
        edges={displayedEdges}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        maxZoom={1.5}
        minZoom={0.15}
        nodeTypes={nodeTypes}
        nodes={displayedNodes}
        onEdgeClick={(event, edge) => { event.stopPropagation(); if (Boolean((edge.data as Record<string, unknown> | undefined)?.isPreview)) return; setSelectedEdgeId(edge.id); setContextMenu(null); }}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onNodeContextMenu={(event, node) => {
          event.preventDefault();
          onNodeSelect(node.id);
          const bounds = surfaceRef.current?.getBoundingClientRect();
          setContextMenu({ x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0), nodeId: node.id });
        }}
        onNodeDragStart={beginNodeDrag}
        onNodeDragStop={(_, draggedNode) => {
          setDraggingHandles(null);
          const nextNodes = nodes.map((node) => node.id === draggedNode.id ? { ...node, position: { ...draggedNode.position } } : node);
          commit(nextNodes, edges);
        }}
        onNodeClick={(_, node) => { onNodeSelect(node.id); setSelectedEdgeId(null); setContextMenu(null); }}
        onNodesChange={onNodesChange}
        onPaneClick={() => { setSelectedEdgeId(null); setContextMenu(null); }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#a9bbcb" gap={26} size={1} />
        <MiniMap className="!hidden md:!block" style={{ width: 120, height: 80 }} maskColor="rgba(229, 237, 246, 0.72)" nodeColor="#7c9fc2" pannable zoomable />
        <Controls className="!hidden" showInteractive={false} />
        <CanvasControls onReset={() => { setNodes(cloneNodes(topic, selectedNodeId)); setEdges(topic.edges.map((edge) => ({ ...edge }))); requestAnimationFrame(() => fitView({ padding: 0.22, duration: 350 })); }} />
      </ReactFlow>
      <GraphEditingToolbar
        canDiscover={nodes.length >= 3}
        canRedo={props.canRedo}
        canUndo={props.canUndo}
        hasSelectedNode={Boolean(selectedNode)}
        isCurated={!topic.isResearch}
        isDiscovering={props.isDiscovering}
        onAdd={addNodeAtCenter}
        onDeleteNode={deleteSelectedNode}
        onDiscover={props.onDiscover}
        onDuplicate={duplicateSelected}
        onEdit={props.onRequestEdit}
        onExport={openExport}
        onRedo={props.onRedo}
        onRestoreTopic={props.onRestoreTopic}
        onUndo={props.onUndo}
      />
      {selectedEdge && <EdgeEditor key={selectedEdge.id} edge={selectedEdge} onCancel={() => setSelectedEdgeId(null)} onDelete={deleteSelectedEdge} onSave={(label) => { commit(nodes, edges.map((edge) => edge.id === selectedEdge.id ? updateEdgeRelationship(edge, label) : edge)); setSelectedEdgeId(null); }} />}
      {contextMenu && contextMenu.nodeId === selectedNodeId && (
        <div className="atlas-context-menu" onContextMenu={(event) => event.preventDefault()} style={{ left: contextMenu.x, top: contextMenu.y }}>
          <button onClick={() => { props.onRequestEdit(); setContextMenu(null); }} type="button"><Pencil size={14} /> {t("edit")}</button>
          <button onClick={duplicateSelected} type="button"><Copy size={14} /> {t("duplicate")}</button>
          <button className="danger" disabled={nodes.length <= 1} onClick={deleteSelectedNode} type="button"><Trash2 size={14} /> {t("delete")}</button>
        </div>
      )}
      <MapExportDialog
        isOpen={exportOpen}
        onClose={() => { if (exportStatus.phase !== "working") setExportOpen(false); }}
        onExportJson={exportJson}
        onExportPng={exportPng}
        status={exportStatus}
      />
    </div>
  );
}

export function KnowledgeMap(props: KnowledgeMapProps) {
  const { t } = useLocale();
  return (
    <div className="atlas-canvas relative min-h-[32rem] flex-1 overflow-hidden lg:min-h-0">
      <ReactFlowProvider><MapSurface {...props} /></ReactFlowProvider>
      <div className="pointer-events-none absolute left-5 top-5 z-10 max-w-xs">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{t("knowledgeMap")}</p>
        <p className="mt-1 text-xs text-slate-600">{t("mapHint")}</p>
      </div>
    </div>
  );
}
