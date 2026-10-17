"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Locale = "zh" | "en";

const messages = {
  brandTagline: { zh: "Explore Your connections", en: "Explore your connections" },
  knowledgeSystem: { zh: "知识发现系统", en: "Knowledge discovery system" },
  backToGuide: { zh: "返回 Atlas Research 导览页", en: "Back to the Atlas Research guide" },
  researchQuestion: { zh: "研究问题", en: "Research question" },
  research: { zh: "研究", en: "Research" },
  topics: { zh: "精选主题", en: "Topics" },
  atlasTopics: { zh: "Atlas 主题", en: "Atlas topics" },
  curatedExamples: { zh: "选择一个精选主题开始探索，也可以在上方输入问题进行实时研究。", en: "Choose a curated topic to explore, or ask a question above for live web research." },
  knowledgeMap: { zh: "知识地图", en: "Knowledge map" },
  mapHint: { zh: "双击空白处添加笔记 · 拖动节点把手建立连接。", en: "Double-click to add a note · Drag handles to connect." },
  connectedIdeas: { zh: "5 个相连观点", en: "5 connected ideas" },
  retrievedSources: { zh: "个检索来源", en: "retrieved sources" },
  aiSynthesisNotice: { zh: "基于有限网页检索的 AI 综合。选择节点可查看解释与引用。", en: "AI synthesis from a limited web search. Select a node to inspect its explanation and citations." },
  searchingMap: { zh: "正在检索网页并构建有来源支持的connection MAP…", en: "Searching the web and building a source-grounded map…" },
  retry: { zh: "重试", en: "Retry" },
  failedMapPreserved: { zh: "之前的地图仍然保留；它不是本次失败请求的结果。", en: "The previous map remains visible; it is not a result for this failed request." },
  addNode: { zh: "添加节点", en: "Add node" },
  discover: { zh: "发现连接", en: "Discover" },
  discovering: { zh: "发现中…", en: "Discovering…" },
  discoverHelp: { zh: "研究尚未被注意的节点关系与连接(推荐)", en: "Research overlooked connections" },
  export: { zh: "导出", en: "Export" },
  exportMap: { zh: "导出知识地图", en: "Export knowledge map" },
  undo: { zh: "撤销", en: "Undo" },
  redo: { zh: "重做", en: "Redo" },
  editNode: { zh: "编辑节点", en: "Edit node" },
  duplicateNode: { zh: "复制节点", en: "Duplicate node" },
  deleteNode: { zh: "删除节点", en: "Delete node" },
  restoreTopic: { zh: "恢复原始精选主题", en: "Restore original topic" },
  question: { zh: "问题", en: "Question" },
  concept: { zh: "概念", en: "Concept" },
  evidence: { zh: "证据", en: "Evidence" },
  debate: { zh: "争议", en: "Debate" },
  note: { zh: "笔记", en: "Note" },
  guidingQuestion: { zh: "引导问题", en: "Guiding question" },
  coreConcept: { zh: "核心概念", en: "Core concept" },
  evidenceTrail: { zh: "证据线索", en: "Evidence trail" },
  activeDebate: { zh: "核心争议", en: "Active debate" },
  personalNote: { zh: "个人笔记", en: "Personal note" },
  edited: { zh: "已编辑", en: "Edited" },
  user: { zh: "用户", en: "User" },
  type: { zh: "类型", en: "Type" },
  title: { zh: "标题", en: "Title" },
  summary: { zh: "摘要", en: "Summary" },
  detailedExplanation: { zh: "详细解释", en: "Detailed explanation" },
  cancel: { zh: "取消", en: "Cancel" },
  save: { zh: "保存", en: "Save" },
  originalCitationNote: { zh: "原始引用会保留供参考，但不会自动为你的修改提供证据支持", en: "Original citations are preserved for reference, but they do not automatically support your edits." },
  edit: { zh: "编辑", en: "Edit" },
  duplicate: { zh: "复制", en: "Duplicate" },
  delete: { zh: "删除", en: "Delete" },
  liveResearch: { zh: "实时研究", en: "Live research" },
  aiResearch: { zh: "AI 研究", en: "AI research" },
  curatedPath: { zh: "精选路径", en: "Curated path" },
  userCreated: { zh: "用户创建", en: "User created" },
  userEdited: { zh: "用户编辑", en: "User edited" },
  exploreDeeper: { zh: "深入探索", en: "Explore deeper" },
  researchingBranch: { zh: "我正在研究这个分支…", en: "Researching this branch…" },
  expansionLimit: { zh: "这张地图已达到当前扩展上限。", en: "This map has reached its current expansion limit." },
  connections: { zh: "连接", en: "Connections" },
  supportingSources: { zh: "支持来源", en: "Supporting sources" },
  originalResearchSources: { zh: "原始研究来源", en: "Original research sources" },
  noSource: { zh: "该节点没有附加来源。", en: "No source is attached to this node." },
  userAuthoredStatus: { zh: "用户创作内容 · 未经来源验证", en: "User-authored content • not source-verified" },
  sourceSupportedStatus: { zh: "来源支持 · 根据模型判断", en: "Source-supported • according to the model" },
  synthesisStatus: { zh: "模型解释 / 综合", en: "Model interpretation / synthesis" },
  unverifiedStatus: { zh: "未被检索结果验证", en: "Not verified by retrieved results" },
  whyMatters: { zh: "为什么重要", en: "Why this matters" },
  curatedTopicNotice: { zh: "精选知识路径 · 可自由编辑并继续探索。", en: "Curated knowledge path • ready to edit and explore." },
  discoveryEngine: { zh: "发现引擎", en: "Discovery engine" },
  unexpectedConnections: { zh: "意料之外的连接", en: "Unexpected connections" },
  discoveryIntro: { zh: "仅提供研究辅助建议。预览不会修改你的地图。", en: "Research-assisted suggestions only. Previewing never changes your map." },
  researchingConnections: { zh: "正在研究连接…", en: "Researching connections…" },
  discoveryProgress: { zh: "正在分析空白、搜索网页并核对证据。", en: "Analyzing gaps, searching the web, and checking evidence." },
  searchAgain: { zh: "再次搜索", en: "Search again" },
  supported: { zh: "证据支持", en: "Supported" },
  mixedEvidence: { zh: "证据不一", en: "Mixed evidence" },
  hypothesis: { zh: "假设", en: "Hypothesis" },
  previewConnection: { zh: "预览连接", en: "Preview connection" },
  endPreview: { zh: "结束连接预览", en: "End connection preview" },
  whyInteresting: { zh: "为什么值得关注", en: "Why it matters" },
  limits: { zh: "局限", en: "Limits" },
  noDirectEvidence: { zh: "没有检索摘要直接支持这条连接；请将其视为待研究的假设。", en: "No retrieved excerpt directly supports this link; treat it as a research hypothesis." },
  accept: { zh: "接受连接", en: "Accept" },
  dismiss: { zh: "忽略", en: "Dismiss" },
  explore: { zh: "继续研究", en: "Explore" },
  discoverAgain: { zh: "重新发现", en: "Discover again" },
  relationship: { zh: "关系标签", en: "Relationship" },
  closeEditor: { zh: "关闭关系编辑器", en: "Close relationship editor" },
  fitView: { zh: "适应画布", en: "Fit graph to view" },
  zoomIn: { zh: "放大", en: "Zoom in" },
  resetMovement: { zh: "重置未提交的移动", en: "Reset uncommitted movement" },
  closeDiscovery: { zh: "关闭发现面板", en: "Close discovery panel" },
  language: { zh: "切换到英文", en: "Switch to Chinese" },
} as const;

export type MessageKey = keyof typeof messages;

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: MessageKey) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = "curiosity-atlas-locale";

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial: Locale = stored === "en" || stored === "zh" ? stored : "en";
    document.documentElement.lang = initial === "zh" ? "zh-CN" : "en";
    const timer = window.setTimeout(() => setLocaleState(initial), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  };

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    setLocale,
    toggleLocale: () => setLocale(locale === "zh" ? "en" : "zh"),
    t: (key) => messages[key][locale],
  }), [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider.");
  return context;
}
