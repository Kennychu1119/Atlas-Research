"use client";

import { Copy, Download, FileText, HelpCircle, Lightbulb, LoaderCircle, MessageSquareWarning, Pencil, Plus, Redo2, RotateCcw, SearchCheck, Trash2, Undo2, Waypoints, X } from "lucide-react";
import { useState } from "react";
import type { Edge } from "@xyflow/react";
import type { NodeKind } from "@/types/atlas";
import { useLocale } from "@/i18n/locale-provider";

const nodeKinds: { kind: NodeKind; icon: typeof HelpCircle }[] = [
  { kind: "question", icon: HelpCircle },
  { kind: "concept", icon: Lightbulb },
  { kind: "evidence", icon: SearchCheck },
  { kind: "debate", icon: MessageSquareWarning },
  { kind: "note", icon: FileText },
];

type GraphEditingToolbarProps = {
  canRedo: boolean;
  canUndo: boolean;
  canDiscover: boolean;
  hasSelectedNode: boolean;
  isCurated: boolean;
  isDiscovering: boolean;
  onAdd: (kind: NodeKind) => void;
  onDeleteNode: () => void;
  onDiscover: () => void;
  onDuplicate: () => void;
  onEdit: () => void;
  onExport: () => void;
  onRedo: () => void;
  onRestoreTopic: () => void;
  onUndo: () => void;
};

export function GraphEditingToolbar(props: GraphEditingToolbarProps) {
  const [adding, setAdding] = useState(false);
  const { t } = useLocale();
  return (
    <div aria-label={t("knowledgeMap")} className="atlas-edit-toolbar" role="toolbar">
      <div className="relative">
        <button aria-expanded={adding} aria-label={t("addNode")} className="atlas-edit-tool atlas-edit-tool--primary" onClick={() => setAdding((value) => !value)} title={t("addNode")} type="button">
          <Plus size={16} /><span>{t("addNode")}</span>
        </button>
        {adding && (
          <div className="atlas-add-menu" role="menu">
            {nodeKinds.map(({ kind, icon: Icon }) => (
              <button key={kind} onClick={() => { props.onAdd(kind); setAdding(false); }} role="menuitem" type="button">
                <Icon size={15} /><span>{t(kind)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <button aria-label={t("discover")} className="atlas-edit-tool atlas-edit-tool--discover" disabled={!props.canDiscover || props.isDiscovering} onClick={props.onDiscover} title={t("discoverHelp")} type="button">
        {props.isDiscovering ? <LoaderCircle className="animate-spin" size={16} /> : <Waypoints size={16} />}<span>{props.isDiscovering ? t("discovering") : t("discover")}</span>
      </button>
      <button aria-label={t("exportMap")} className="atlas-edit-tool" onClick={props.onExport} title={t("exportMap")} type="button"><Download size={16} /><span>{t("export")}</span></button>
      <span className="atlas-tool-divider" />
      <button aria-label={t("undo")} className="atlas-edit-tool" disabled={!props.canUndo} onClick={props.onUndo} title={`${t("undo")} (Ctrl/⌘ Z)`} type="button"><Undo2 size={16} /></button>
      <button aria-label={t("redo")} className="atlas-edit-tool" disabled={!props.canRedo} onClick={props.onRedo} title={`${t("redo")} (Ctrl/⌘ Shift Z)`} type="button"><Redo2 size={16} /></button>
      <span className="atlas-tool-divider" />
      <button aria-label={t("editNode")} className="atlas-edit-tool" disabled={!props.hasSelectedNode} onClick={props.onEdit} title={t("editNode")} type="button"><Pencil size={15} /></button>
      <button aria-label={t("duplicateNode")} className="atlas-edit-tool" disabled={!props.hasSelectedNode} onClick={props.onDuplicate} title={`${t("duplicate")} (Ctrl/⌘ D)`} type="button"><Copy size={15} /></button>
      <button aria-label={t("deleteNode")} className="atlas-edit-tool atlas-edit-tool--danger" disabled={!props.hasSelectedNode} onClick={props.onDeleteNode} title={t("deleteNode")} type="button"><Trash2 size={15} /></button>
      {props.isCurated && <button aria-label={t("restoreTopic")} className="atlas-edit-tool" onClick={props.onRestoreTopic} title={t("restoreTopic")} type="button"><RotateCcw size={15} /></button>}
    </div>
  );
}

type EdgeEditorProps = {
  edge: Edge;
  onCancel: () => void;
  onDelete: () => void;
  onSave: (label: string) => void;
};

export function EdgeEditor({ edge, onCancel, onDelete, onSave }: EdgeEditorProps) {
  const { locale, t } = useLocale();
  const [label, setLabel] = useState(typeof edge.label === "string" ? edge.label : locale === "zh" ? "相关" : "related to");
  return (
    <form className="atlas-edge-editor" onSubmit={(event) => { event.preventDefault(); onSave(label); }}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="edge-relationship">{t("relationship")}</label>
        <button aria-label={t("closeEditor")} onClick={onCancel} type="button"><X size={14} /></button>
      </div>
      <input autoFocus id="edge-relationship" maxLength={100} onChange={(event) => setLabel(event.target.value)} value={label} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <button className="atlas-edge-delete" onClick={onDelete} type="button"><Trash2 size={13} /> {t("delete")}</button>
        <button className="atlas-edge-save" disabled={!label.trim()} type="submit">{t("save")}</button>
      </div>
    </form>
  );
}
