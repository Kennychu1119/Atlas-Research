"use client";

import { AlertCircle, ArrowUpRight, BookOpen, Clock3, Copy, Layers3, LoaderCircle, Pencil, Save, Sparkles, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { EditableNodeFields } from "@/lib/graph-editing";
import type { AtlasNode, AtlasTopic, NodeKind } from "@/types/atlas";
import { localizedNodeCopy, localizedReadingTime, localizedTopicCopy } from "@/i18n/curated-content";
import { useLocale, type MessageKey } from "@/i18n/locale-provider";

type DetailPanelProps = {
  node: AtlasNode;
  topic: AtlasTopic;
  canExpand?: boolean;
  expansionError?: string | null;
  expansionNotice?: string | null;
  isExpanding?: boolean;
  onExpand?: () => void;
  isEditing?: boolean;
  onBeginEdit?: () => void;
  onCancelEdit?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onSaveEdit?: (fields: EditableNodeFields) => void;
};

const labelKeys: Record<NodeKind, MessageKey> = {
  question: "guidingQuestion",
  concept: "coreConcept",
  evidence: "evidenceTrail",
  debate: "activeDebate",
  note: "personalNote",
};

const nodeKinds: NodeKind[] = ["question", "concept", "evidence", "debate", "note"];

export function DetailPanel({ node, topic, canExpand = false, expansionError, expansionNotice, isExpanding = false, onExpand, isEditing = false, onBeginEdit, onCancelEdit, onDelete, onDuplicate, onSaveEdit }: DetailPanelProps) {
  const { locale, t } = useLocale();
  const copy = localizedNodeCopy(node.id, node.data, locale);
  const topicCopy = localizedTopicCopy(topic, locale);
  const { kind, readingTime } = node.data;
  const { title, summary } = copy;
  const [draft, setDraft] = useState<EditableNodeFields>({ title, summary, explanation: node.data.explanation ?? "", kind });

  if (isEditing) {
    return (
      <aside className="atlas-panel atlas-detail-panel p-5 xl:my-3 xl:mr-3 xl:w-[19rem] xl:shrink-0 xl:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-emerald-200">{t("editNode")}</p>
          <button aria-label={t("cancel")} className="atlas-panel-icon-button" onClick={onCancelEdit} type="button"><X size={16} /></button>
        </div>
        <form className="atlas-node-form mt-5" onSubmit={(event) => { event.preventDefault(); if (draft.title.trim() && draft.summary.trim()) onSaveEdit?.(draft); }}>
          <label>{t("type")}<select onChange={(event) => setDraft((value) => ({ ...value, kind: event.target.value as NodeKind }))} value={draft.kind}>{nodeKinds.map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label>
          <label>{t("title")}<input autoFocus maxLength={180} onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))} required value={draft.title} /></label>
          <label>{t("summary")}<textarea maxLength={800} onChange={(event) => setDraft((value) => ({ ...value, summary: event.target.value }))} required rows={4} value={draft.summary} /></label>
          <label>{t("detailedExplanation")}<textarea maxLength={4000} onChange={(event) => setDraft((value) => ({ ...value, explanation: event.target.value }))} rows={7} value={draft.explanation} /></label>
          {node.data.sourceIds?.length ? <p className="atlas-edit-citation-note">{t("originalCitationNote")}</p> : null}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="atlas-form-secondary" onClick={onCancelEdit} type="button">{t("cancel")}</button>
            <button className="atlas-form-primary" disabled={!draft.title.trim() || !draft.summary.trim()} type="submit"><Save size={14} /> {t("save")}</button>
          </div>
        </form>
      </aside>
    );
  }

  return (
    <aside className="atlas-panel atlas-detail-panel p-5 xl:my-3 xl:mr-3 xl:w-[19rem] xl:shrink-0 xl:p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.15em]" style={{ color: topic.accent }}>
        {t(labelKeys[kind])}
      </p>
      <div className="atlas-detail-actions">
        <button aria-label={t("editNode")} onClick={onBeginEdit} title={t("edit")} type="button"><Pencil size={14} /></button>
        <button aria-label={t("duplicateNode")} onClick={onDuplicate} title={t("duplicate")} type="button"><Copy size={14} /></button>
        <button aria-label={t("deleteNode")} onClick={onDelete} title={t("delete")} type="button"><Trash2 size={14} /></button>
      </div>
      <h2 className="mt-3 font-serif text-3xl leading-[1.08] tracking-tight text-white">{title}</h2>
      <p className="mt-4 text-sm leading-6 text-slate-300">{summary}</p>
      <div className="mt-6 flex flex-wrap gap-2 border-y border-white/10 py-4 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1.5"><Clock3 size={13} /> {node.data.origin === "user" ? t("personalNote") : topic.isResearch ? t("liveResearch") : `${localizedReadingTime(readingTime, locale)}${locale === "en" ? " read" : "阅读"}`}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1.5"><Layers3 size={13} /> {node.data.origin === "user" ? t("userCreated") : node.data.userEdited ? t("userEdited") : topic.isResearch ? t("aiResearch") : t("curatedPath")}</span>
      </div>
      {onExpand && (
        <div className="mt-5 space-y-3">
          <button
            className="atlas-expand-button"
            disabled={!canExpand || isExpanding}
            onClick={onExpand}
            type="button"
          >
            {isExpanding ? <LoaderCircle className="animate-spin" size={16} /> : <Sparkles size={16} />}
            <span>{isExpanding ? t("researchingBranch") : t("exploreDeeper")}</span>
          </button>
          {!canExpand && !isExpanding && <p className="text-xs text-slate-400">{t("expansionLimit")}</p>}
          {expansionError && <p className="atlas-expansion-message atlas-expansion-message--error" role="alert"><AlertCircle size={14} /> {expansionError}</p>}
          {expansionNotice && !expansionError && <p aria-live="polite" className="atlas-expansion-message">{expansionNotice}</p>}
        </div>
      )}
      {topic.isResearch || node.data.origin === "user" || node.data.userEdited ? (
        <section className="mt-5 space-y-4 text-sm leading-6">
          <p className="rounded-xl border border-white/15 bg-white/5 p-3 text-sky-100">
            {node.data.origin === "user" ? t("userAuthoredStatus") : node.data.evidenceStatus === "retrieved" ? t("sourceSupportedStatus") : node.data.evidenceStatus === "synthesis" ? t("synthesisStatus") : t("unverifiedStatus")}
          </p>
          <p className="whitespace-pre-wrap text-slate-200">{node.data.explanation}</p>
          <h3 className="font-semibold text-white">{t("connections")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {topic.edges.filter((edge) => edge.source === node.id || edge.target === node.id).map((edge) => (
              <li key={edge.id} className="rounded-lg border border-white/10 p-2">
                {(() => { const related = topic.nodes.find((item) => item.id === edge.source); return related ? localizedNodeCopy(related.id, related.data, locale).title : edge.source; })()}
                {" → "}{edge.label}{" → "}
                {(() => { const related = topic.nodes.find((item) => item.id === edge.target); return related ? localizedNodeCopy(related.id, related.data, locale).title : edge.target; })()}
              </li>
            ))}
          </ul>
          <h3 className="font-semibold text-white">{node.data.userEdited && node.data.origin !== "user" ? t("originalResearchSources") : t("supportingSources")}</h3>
          {(node.data.sourceIds?.length ?? 0) === 0 && <p className="text-slate-400">{t("noSource")}</p>}
          {(topic.sources ?? []).filter((source) => node.data.sourceIds?.includes(source.id)).map((source) => (
            <article className="rounded-xl border border-white/12 bg-white/5 p-3" key={source.id}>
              <a className="inline-flex items-start gap-2 break-words text-sky-200 underline underline-offset-4" href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title}<ArrowUpRight className="mt-1 shrink-0" size={14} />
              </a>
              <p className="mt-1 break-all text-xs text-slate-400">{source.domain}</p>
              <p className="mt-2 text-xs text-slate-300">{source.snippet}</p>
            </article>
          ))}
          {node.data.userEdited && (node.data.sourceIds?.length ?? 0) > 0 && <p className="atlas-edit-citation-note">{locale === "zh" ? "这些来源属于原始 AI 内容，不会自动成为你修改内容的引用。" : "These sources belonged to the original AI content and are not automatically citations for your changes."}</p>}
          <p className="text-xs text-slate-400">{node.data.origin === "user" ? (locale === "zh" ? "个人内容保存在本浏览器中，不会被呈现为经 AI 验证的研究。" : "Personal content is stored in this browser and is not presented as AI-verified research.") : topic.isResearch ? (locale === "zh" ? "AI 解释基于有限的搜索摘要。来源链接来自实际检索，但论断与引用尚未经过独立验证，结果也并不全面。" : "AI-generated explanations based on limited search excerpts. Source links are retrieved, but claims and citations have not been independently verified. Results are not comprehensive.") : (locale === "zh" ? "用户修改保存在本浏览器中，并与原始精选内容保持分离。" : "User edits are stored locally and remain separate from the original curated content.")}</p>
        </section>
      ) : <div className="mt-6 rounded-2xl border border-white/12 bg-white/6 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,.1)]">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-100"><BookOpen size={16} /> {t("whyMatters")}</div>
        <p className="mt-2 text-xs leading-5 text-slate-400">{locale === "zh" ? `沿着画布中的连接，看看这个观点如何帮助理解更大的“${topicCopy.title}”问题。` : `Follow the connections on the canvas to see how this idea informs the larger ${topicCopy.title.toLowerCase()} question.`}</p>
      </div>}
      {!topic.isResearch && <p className="mt-5 text-xs text-slate-400">{t("curatedTopicNotice")}</p>}
    </aside>
  );
}
