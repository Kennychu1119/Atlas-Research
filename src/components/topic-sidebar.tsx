import { ChevronRight, Network } from "lucide-react";
import type { AtlasTopic, TopicId } from "@/types/atlas";
import { localizedTopicCopy } from "@/i18n/curated-content";
import { useLocale } from "@/i18n/locale-provider";

type TopicSidebarProps = {
  topics: AtlasTopic[];
  activeTopicId: TopicId;
  isResearchActive: boolean;
  onSelect: (id: TopicId) => void;
};

export function TopicSidebar({ topics, activeTopicId, isResearchActive, onSelect }: TopicSidebarProps) {
  const { locale, t } = useLocale();
  return (
    <aside className="atlas-panel atlas-topic-sidebar order-2 p-4 lg:order-none lg:my-3 lg:ml-3 lg:w-60 lg:shrink-0 lg:p-4">
      <div className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">
        <Network size={14} />
        {t("atlasTopics")}
      </div>
      <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {topics.map((topic) => {
          const active = !isResearchActive && topic.id === activeTopicId;
          const copy = localizedTopicCopy(topic, locale);
          return (
            <button
              className={`atlas-topic-button group min-w-48 rounded-2xl border p-3 text-left transition lg:min-w-0 ${active ? "atlas-topic-button--active" : ""}`}
              key={topic.id}
              onClick={() => onSelect(topic.id as TopicId)}
              aria-pressed={active}
              type="button"
            >
              <span className="mb-2 block size-1.5 rounded-full" style={{ backgroundColor: topic.accent }} />
              <span className="flex items-center justify-between gap-2 text-sm font-medium text-slate-100">
                {copy.title}
                <ChevronRight className={`shrink-0 text-slate-500 transition ${active ? "translate-x-0.5 text-white" : "group-hover:translate-x-0.5"}`} size={15} />
              </span>
              <span className="mt-1.5 line-clamp-2 block text-xs leading-5 text-slate-400 lg:line-clamp-none">{copy.eyebrow}</span>
            </button>
          );
        })}
      </nav>
      <p className="mt-6 hidden border-t border-white/10 pt-4 text-xs leading-5 text-slate-400 lg:block">
        {t("curatedExamples")}
      </p>
    </aside>
  );
}
