"use client";

import { AlertCircle, ArrowUpRight, Check, Compass, Eye, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import type { AtlasTopic, ConnectionSuggestion, DiscoveryResult } from "@/types/atlas";
import { localizedNodeCopy } from "@/i18n/curated-content";
import { useLocale } from "@/i18n/locale-provider";

type DiscoveryPanelProps = {
  error: string | null;
  isLoading: boolean;
  result: DiscoveryResult | null;
  selectedSuggestionId: string | null;
  topic: AtlasTopic;
  onAccept: (suggestion: ConnectionSuggestion) => void;
  onClose: () => void;
  onDismiss: (suggestionId: string) => void;
  onExplore: (suggestion: ConnectionSuggestion) => void;
  onRefresh: () => void;
  onSelect: (suggestionId: string | null) => void;
};

export function DiscoveryPanel(props: DiscoveryPanelProps) {
  const { locale, t } = useLocale();
  const nodeTitle = (id: string) => {
    const node = props.topic.nodes.find((item) => item.id === id);
    return node ? localizedNodeCopy(node.id, node.data, locale).title : id;
  };
  const statusLabels = { supported: t("supported"), mixed: t("mixedEvidence"), hypothesis: t("hypothesis") } as const;
  return (
    <aside className="atlas-panel atlas-detail-panel atlas-discovery-panel p-5 xl:my-3 xl:mr-3 xl:w-[19rem] xl:shrink-0 xl:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-cyan-200">{t("discoveryEngine")}</p>
          <h2 className="mt-2 font-serif text-2xl leading-tight text-white">{t("unexpectedConnections")}</h2>
        </div>
        <button aria-label={t("closeDiscovery")} className="atlas-panel-icon-button" onClick={props.onClose} type="button"><X size={16} /></button>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-400">{t("discoveryIntro")}</p>

      {props.isLoading && (
        <div aria-live="polite" className="atlas-discovery-loading">
          <LoaderCircle className="animate-spin" size={18} />
          <div><strong>{t("researchingConnections")}</strong><span>{t("discoveryProgress")}</span></div>
        </div>
      )}

      {props.error && !props.isLoading && (
        <div className="atlas-discovery-error" role="alert">
          <AlertCircle size={16} /><span>{props.error}</span>
          <button onClick={props.onRefresh} type="button"><RefreshCw size={13} /> {t("retry")}</button>
        </div>
      )}

      {!props.isLoading && !props.error && props.result?.notice && props.result.suggestions.length === 0 && (
        <div className="atlas-discovery-empty"><Compass size={20} /><p>{props.result.notice}</p><button onClick={props.onRefresh} type="button"><RefreshCw size={13} /> {t("searchAgain")}</button></div>
      )}

      {!props.isLoading && props.result && props.result.suggestions.length > 0 && (
        <div className="mt-5 space-y-3">
          {props.result.suggestions.map((suggestion) => {
            const selected = props.selectedSuggestionId === suggestion.id;
            const sources = props.result?.sources.filter((source) => suggestion.supportingSourceIds.includes(source.id)) ?? [];
            return (
              <article className={`atlas-discovery-card ${selected ? "atlas-discovery-card--selected" : ""}`} key={suggestion.id} onClick={() => props.onSelect(selected ? null : suggestion.id)}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`atlas-evidence-badge atlas-evidence-badge--${suggestion.evidenceStatus}`}>{statusLabels[suggestion.evidenceStatus]}</span>
                  <button aria-label={selected ? t("endPreview") : t("previewConnection")} className="atlas-preview-button" onClick={(event) => { event.stopPropagation(); props.onSelect(selected ? null : suggestion.id); }} type="button"><Eye size={13} /></button>
                </div>
                <h3>{nodeTitle(suggestion.sourceNodeId)} <span>↔</span> {nodeTitle(suggestion.targetNodeId)}</h3>
                <p className="atlas-relationship-label">{suggestion.relationshipLabel}</p>
                <p>{suggestion.explanation}</p>
                <div className="atlas-insight"><strong>{t("whyInteresting")}</strong><span>{suggestion.insight}</span></div>
                <div className="atlas-limitations"><strong>{t("limits")}</strong><span>{suggestion.limitations}</span></div>
                {sources.length > 0 && <div className="atlas-discovery-sources">{sources.map((source) => <a href={source.url} key={source.id} onClick={(event) => event.stopPropagation()} rel="noopener noreferrer" target="_blank">{source.title}<ArrowUpRight size={11} /></a>)}</div>}
                {sources.length === 0 && <p className="atlas-hypothesis-note">{t("noDirectEvidence")}</p>}
                <div className="atlas-discovery-actions">
                  <button className="accept" onClick={(event) => { event.stopPropagation(); props.onAccept(suggestion); }} type="button"><Check size={13} /> {t("accept")}</button>
                  <button onClick={(event) => { event.stopPropagation(); props.onDismiss(suggestion.id); }} type="button">{t("dismiss")}</button>
                  <button disabled={props.isLoading} onClick={(event) => { event.stopPropagation(); props.onExplore(suggestion); }} type="button"><Search size={13} /> {t("explore")}</button>
                </div>
              </article>
            );
          })}
          <button className="atlas-discover-again" onClick={props.onRefresh} type="button"><RefreshCw size={13} /> {t("discoverAgain")}</button>
        </div>
      )}
    </aside>
  );
}
