"use client";

import { BaseEdge, EdgeLabelRenderer, getBezierPath, useNodes, type EdgeProps } from "@xyflow/react";
import { useMemo, useState } from "react";
import { portExit, routeBetween, routeLabelPoint } from "@/lib/graph-routing";

export function KnowledgeEdge(props: EdgeProps) {
  const nodes = useNodes();
  const [hovered, setHovered] = useState(false);
  const isDragging = Boolean(props.data?.isDragging);
  const isDense = Boolean(props.data?.isDense);
  const isFocused = Boolean(props.data?.isFocused);
  const isPreview = Boolean(props.data?.isPreview);
  const route = useMemo(() => {
    // A simple live preview is much more stable while React Flow updates a node's
    // coordinates every pointer move. The obstacle-aware path is restored on drop.
    if (isDragging || isDense || isPreview) return [];
    const clearance = 18 + Number(props.data?.lane ?? 0) * 5;
    const boxes = nodes.map((node) => ({
      id: node.id, x: node.position.x - clearance, y: node.position.y - clearance,
      width: (node.measured?.width ?? 220) + clearance * 2,
      height: (node.measured?.height ?? 148) + clearance * 2,
    }));
    const start = { x: props.sourceX, y: props.sourceY };
    const end = { x: props.targetX, y: props.targetY };
    const outsideStart = portExit(start, props.sourcePosition, clearance);
    const outsideEnd = portExit(end, props.targetPosition, clearance);
    const middle = routeBetween(outsideStart, outsideEnd, boxes);
    // When the user drags nodes on top of one another, no obstacle-free route may exist.
    return middle.length ? [start, ...middle, end] : [start, end];
  }, [isDense, isDragging, isPreview, nodes, props.sourceX, props.sourceY, props.targetX, props.targetY, props.sourcePosition, props.targetPosition, props.data?.lane]);
  const [previewPath, previewLabelX, previewLabelY] = getBezierPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    sourcePosition: props.sourcePosition,
    targetX: props.targetX,
    targetY: props.targetY,
    targetPosition: props.targetPosition,
    curvature: 0.24 + Number(props.data?.lane ?? 0) * 0.025,
  });
  const labelPoint = isDense || isPreview ? { x: previewLabelX, y: previewLabelY } : routeLabelPoint(route);
  const path = isDragging || isDense || isPreview ? previewPath : route.map((point, index) => (index ? "L" : "M") + point.x + "," + point.y).join(" ");
  const emphasized = hovered || props.selected || isFocused || isPreview;
  const edgeStyle = {
    ...props.style,
    opacity: isDragging ? 0.6 : isPreview ? 0.96 : isDense && !emphasized ? 0.4 : emphasized ? 0.94 : 0.72,
    stroke: isPreview ? "#6c65d8" : emphasized ? "#3f83c5" : props.style?.stroke ?? "#4d6b88",
    strokeWidth: isPreview ? 2.2 : emphasized ? 1.9 : isDense ? 1.25 : props.style?.strokeWidth ?? 1.4,
    transition: "opacity 160ms ease, stroke 160ms ease, stroke-width 160ms ease",
  };
  return (
    <g onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <BaseEdge id={props.id} path={path} style={edgeStyle} markerEnd={props.markerEnd} interactionWidth={20} />
      {props.label && !isDragging && (isPreview || hovered || props.selected) && (
        <EdgeLabelRenderer>
          <div className={`atlas-edge-label ${isPreview ? "atlas-edge-label--preview" : ""}`} style={{ transform: `translate(-50%, -50%) translate(${labelPoint.x}px, ${labelPoint.y}px)` }}>
            {props.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
