import Image from "next/image";
import { ArrowUpRight, LoaderCircle, MessageSquareText, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { LanguageSwitch } from "@/components/language-switch";
import { useLocale } from "@/i18n/locale-provider";
import { trackAtlasLogoActivation } from "@/lib/pelican-mode";

type TopBarProps = {
  question: string;
  isLoading: boolean;
  isResearchActive: boolean;
  onQuestionChange: (question: string) => void;
  onSubmit: () => void;
  onReturnToTopics: () => void;
  onFeedback: () => void;
};

export function TopBar({ question, isLoading, isResearchActive, onQuestionChange, onSubmit, onReturnToTopics, onFeedback }: TopBarProps) {
  const isComposing = useRef(false);
  const { locale, t } = useLocale();

  return (
    <header className="atlas-topbar flex min-h-16 flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
      <Link aria-label={t("backToGuide")} className="flex items-center gap-3" href="/" onClick={trackAtlasLogoActivation}>
        <div className="atlas-logo grid size-9 place-items-center rounded-xl text-[#d9f7ff]">
          <Image alt="" aria-hidden="true" height={36} priority src="/atlas-mark.png" width={36} />
        </div>
        <div>
          <p className="font-serif text-lg leading-none tracking-tight text-white">Atlas Research</p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.17em] text-sky-100/65">{t("brandTagline")}</p>
          <span aria-label="Powered by Kenny" className="atlas-powered">
            <span>Powered by</span>
            <strong>Kenny</strong>
            <i aria-hidden="true" />
          </span>
        </div>
      </Link>
      <form
        className="atlas-question-form order-3 flex w-full items-center gap-2 sm:order-none sm:mx-auto sm:max-w-xl sm:flex-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (isComposing.current) return;
          onSubmit();
        }}
      >
        <Search aria-hidden="true" className="ml-3 shrink-0 text-sky-100/65" size={15} />
        <label className="sr-only" htmlFor="research-question">{t("researchQuestion")}</label>
        <input
          disabled={isLoading}
          id="research-question"
          lang="zh-CN"
          maxLength={500}
          onChange={(event) => onQuestionChange(event.target.value)}
          onCompositionEnd={() => { isComposing.current = false; }}
          onCompositionStart={() => { isComposing.current = true; }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (isComposing.current || event.nativeEvent.isComposing)) event.preventDefault();
          }}
          placeholder={locale === "zh" ? "输入任何研究问题…" : "Ask any research question…"}
          value={question}
        />
        <button aria-label={t("researchQuestion")} disabled={isLoading || question.trim().length < 2} type="submit">
          {isLoading ? <LoaderCircle className="animate-spin" size={15} /> : <ArrowUpRight size={15} />}
          <span className="hidden md:inline">{t("research")}</span>
        </button>
      </form>
      <div className="ml-auto flex items-center gap-2">
        <button aria-label={locale === "zh" ? "提交反馈" : "Share feedback"} className="atlas-feedback-trigger" onClick={onFeedback} type="button">
          <MessageSquareText aria-hidden="true" size={14} />
          <span className="hidden lg:inline">{locale === "zh" ? "反馈" : "Feedback"}</span>
        </button>
        <LanguageSwitch />
        {isResearchActive && (
          <button aria-label={t("topics")} className="atlas-topic-return" onClick={onReturnToTopics} type="button">
            <RotateCcw size={14} />
            <span className="hidden sm:inline">{t("topics")}</span>
          </button>
        )}
      </div>
    </header>
  );
}
