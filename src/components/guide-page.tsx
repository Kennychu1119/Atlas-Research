"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, Braces, GitBranch, MoveUpRight, Network, PencilLine, Search, Sparkles } from "lucide-react";
import { LanguageSwitch } from "@/components/language-switch";
import { useLocale, type Locale } from "@/i18n/locale-provider";
import { trackAtlasLogoActivation } from "@/lib/pelican-mode";

const journeys = [
  { number: "01", tone: "mint", en: { eyebrow: "SYSTEMS & SOCIETY", title: "Why do economies grow?", copy: "Trace the causal chain between productivity, institutions, and innovation to see how prosperity compounds across generations.", nodes: ["Productivity", "Institutions", "Innovation"] }, zh: { eyebrow: "系统与社会", title: "经济为何增长？", copy: "沿着生产力、制度与创新之间的因果链，观察繁荣如何跨越代际积累。", nodes: ["生产力", "制度", "创新"] } },
  { number: "02", tone: "blue", en: { eyebrow: "TECHNOLOGY & LABOR", title: "How will AI reshape work?", copy: "Place capabilities, jobs, and governance on one map to reveal the structural tensions behind technological change.", nodes: ["Automation", "New roles", "Governance"] }, zh: { eyebrow: "技术与劳动", title: "AI 将如何重塑工作？", copy: "把能力、岗位与治理放在同一张图上，看见技术变化背后的结构性张力。", nodes: ["自动化", "新岗位", "治理"] } },
  { number: "03", tone: "violet", en: { eyebrow: "MIND & CONSCIOUSNESS", title: "Why do humans dream?", copy: "Connect neural activity, memory consolidation, and theories of consciousness around a question that remains unresolved.", nodes: ["REM sleep", "Memory", "Consciousness"] }, zh: { eyebrow: "心智与意识", title: "人为什么会做梦？", copy: "连接神经活动、记忆整合与意识理论，探索一个仍未被完全解释的问题。", nodes: ["快速眼动", "记忆", "意识"] } },
  { number: "04", tone: "amber", en: { eyebrow: "DEEP HISTORY", title: "How did life originate?", copy: "Follow possible paths from prebiotic chemistry to replication and the first systems capable of evolution.", nodes: ["Chemistry", "Replication", "Evolution"] }, zh: { eyebrow: "深层历史", title: "生命如何起源？", copy: "从前生物化学到复制机制，追踪无生命物质走向演化系统的可能路径。", nodes: ["化学", "复制", "演化"] } },
];

const capabilities = [
  { icon: Search, tag: "LIVE RESEARCH", en: { title: "Research the open web", copy: "Tavily retrieves real web sources, so every exploration begins with traceable material." }, zh: { title: "研究开放网络", copy: "Tavily 检索真实网页来源，让每次探索都从可追溯的材料出发。" } },
  { icon: BookOpenCheck, tag: "SOURCE AWARE", en: { title: "See where ideas come from", copy: "Nodes retain sources and evidence status, keeping facts, synthesis, and hypotheses distinct." }, zh: { title: "看见观点的来源", copy: "节点保留来源与证据状态，事实、综合判断和假设不会混在一起。" } },
  { icon: Network, tag: "KNOWLEDGE GRAPH", en: { title: "Think in relationships", copy: "Turn linear answers into a network you can zoom, drag, rearrange, and continue growing." }, zh: { title: "用关系思考", copy: "把线性答案转换为可以缩放、拖动、重排和继续生长的关系网络。" } },
  { icon: Sparkles, tag: "AI EXPANSION", en: { title: "Explore any branch", copy: "Select any node for deeper research while preserving the map you have already shaped." }, zh: { title: "沿任意分支深入", copy: "选择一个节点继续研究，在保留现有地图的同时增加新的概念与证据。" } },
  { icon: GitBranch, tag: "DISCOVERY", en: { title: "Find hidden connections", copy: "Surface cross-disciplinary mechanisms, tensions, and shared principles with research assistance." }, zh: { title: "发现隐藏连接", copy: "用研究辅助的发现引擎识别跨学科机制、矛盾和未被连接的共同原则。" } },
  { icon: PencilLine, tag: "YOUR CANVAS", en: { title: "Edit with intention", copy: "Create, connect, duplicate, and revise nodes like a whiteboard, with AI and human content clearly distinguished." }, zh: { title: "按你的方式编辑", copy: "像白板一样创建、连接、复制和修改节点；AI 内容与用户内容始终清晰区分。" } },
];

const copy = {
  zh: {
    brandSubtitle: "AI mapping+research", nav: ["理念", "探索路径", "能力", "工作方式"], open: "打开 Atlas", heroTitle: <>把问题变成<br />可以探索的地图</>, heroLede: "从一个问题出发，建立一张可以验证、编辑与继续生长的知识网络", start: "开始探索", how: "看看它如何工作", scroll: "求你往下接着看看", introKicker: "一种不同的学习方式", introTitle: <>从一个问题，到一张<br />真正可探索的地图。</>, introBody: "Atlas Research 的算法不会急着给出一段看似完整的答案。它把关键概念、证据、争议和来源放进同一个可编辑空间，让你看清知识如何连接，也看见仍然未知的部分。", journeyKicker: "01 · 从好奇心开始", journeyTitle: <>选择一个问题<br />沿着连接前进</>, journeyBody: "从主题开始，或输入任何你真正想理解的问题(3W)。每张地图都不是终点，而是一组可以继续追问的入口。", capabilityKicker: "02 · 持续生长的知识空间", capabilityTitle: "我们为深入探究而生", capabilityBody: "研究、验证、连接与编辑在同一个工作流中完成。工具退到背景，但让问题本身留在中央", methodKicker: "03 · 工作方式", methodTitle: <>提问&绘图<br />发现</>, methodBody: "每一步都保留你的控制权。AI 提供研究与结构，你决定哪些关系值得留下。", steps: [["提出问题", "中文或英文都可以，从你真正关心的主题开始。"], ["检索并建立地图", "从有限的真实网页来源生成结构化知识节点。"], ["沿连接继续探索", "展开节点、发现隐藏联系，并亲手调整你的地图。"]], productAria: "Atlas Research 产品界面示意", center: <>好奇心为何<br />重要？</>, productNodes: ["问题", "证据", "连接", "发现"], finalKicker: "下一个问题，就是起点", finalTitle: <>你想从<br />哪儿开始？</>, finalBody: "打开 Atlas，输入一个问题，让第一张知识地图从这里生长。", enter: "进入 Atlas Research", footerTagline: "绘出重要的问题", footerLine: "POWERED AND CREATED BY KENNYCHU · ENJOY THE ALGORITHM", footerOpen: "打开知识地图",
  },
  en: {
    brandSubtitle: "AI mapping+research", nav: ["Idea", "Journeys", "Capabilities", "Method"], open: "Open Atlas", heroTitle: <>Map the questions<br />that move you</>, heroLede: "Turn one open question into a knowledge map you can explore, verify, edit, and keep growing.", start: "Start exploring", how: "See how it works", scroll: "Scroll to explore", introKicker: "A DIFFERENT WAY TO LEARN", introTitle: <>From one question to a map<br />you can truly explore.</>, introBody: "Atlas Research's algorithm does not rush toward a polished paragraph. It brings concepts, evidence, debates, and sources into one editable space—so you can see how knowledge connects and where uncertainty remains.", journeyKicker: "01 · START WITH CURIOSITY", journeyTitle: <>Choose a question.<br />Follow the connections.</>, journeyBody: "Begin with a curated topic or ask anything you genuinely want to understand. Every map is an invitation to continue asking better questions.", capabilityKicker: "02 · A LIVING KNOWLEDGE SPACE", capabilityTitle: "Born for deeper inquiry.", capabilityBody: "Research, verification, connection, and editing live in one workflow. The tools recede so the question can stay at the center.", methodKicker: "03 · HOW IT WORKS", methodTitle: <>Ask. Map.<br />Discover.</>, methodBody: "You remain in control at every step. AI provides research and structure; you decide which relationships deserve a place on the map.", steps: [["Ask a question", "Start in Chinese or English with something you genuinely care about."], ["Research and map", "Build structured knowledge nodes from a limited set of real web sources."], ["Follow the connections", "Expand nodes, discover hidden relationships, and shape the map yourself."]], productAria: "Atlas Research product interface illustration", center: <>Why does<br />curiosity matter?</>, productNodes: ["Questions", "Evidence", "Connections", "Discovery"], finalKicker: "YOUR NEXT QUESTION IS THE BEGINNING", finalTitle: <>What do you want<br />to understand?</>, finalBody: "Open Atlas, ask a question, and let your first knowledge map begin to grow.", enter: "Enter Atlas Research", footerTagline: "Map what matters", footerLine: "POWERED AND CREATED BY KENNYCHU · ENJOY THE ALGORITHM", footerOpen: "Open the map",
  },
} satisfies Record<Locale, Record<string, unknown>>;

function AtlasMark() {
  return <span aria-hidden="true" className="guide-mark"><Image alt="" height={39} priority src="/atlas-mark.png" width={39} /></span>;
}

function MiniGraph({ labels, tone }: { labels: string[]; tone: string }) {
  return <div aria-hidden="true" className={`guide-mini-map guide-mini-map--${tone}`}><svg preserveAspectRatio="none" viewBox="0 0 480 210"><path d="M239 104 C190 48 130 53 87 64" /><path d="M241 106 C309 48 359 70 401 49" /><path d="M240 109 C239 151 310 164 374 157" /></svg><span className="guide-mini-map__center">?</span>{labels.map((label, index) => <span className={`guide-mini-map__node guide-mini-map__node--${index + 1}`} key={label}>{label}</span>)}</div>;
}

export function GuidePage() {
  const { locale } = useLocale();
  const c = copy[locale];
  return (
    <main className="guide-page">
      <header className="guide-nav">
        <Link aria-label="Atlas Research home" className="guide-brand" href="/" onClick={trackAtlasLogoActivation}><AtlasMark /><span><strong>Atlas Research</strong><small>{c.brandSubtitle}</small></span></Link>
        <nav aria-label={locale === "zh" ? "导览页导航" : "Guide navigation"} className="guide-nav__links"><a href="#idea">{c.nav[0]}</a><a href="#journeys">{c.nav[1]}</a><a href="#capabilities">{c.nav[2]}</a><a href="#method">{c.nav[3]}</a></nav>
        <div className="guide-nav__actions"><LanguageSwitch variant="light" /><Link className="guide-nav__cta" href="/atlas">{c.open} <ArrowRight size={15} /></Link></div>
      </header>

      <section className="guide-hero">
        <div aria-hidden="true" className="guide-spectrum"><span className="guide-spectrum__one" /><span className="guide-spectrum__two" /><span className="guide-spectrum__three" /></div>
        <div aria-hidden="true" className="guide-constellation"><span className="guide-constellation__line guide-constellation__line--one" /><span className="guide-constellation__line guide-constellation__line--two" /><span className="guide-constellation__line guide-constellation__line--three" /><i className="guide-constellation__dot guide-constellation__dot--one" /><i className="guide-constellation__dot guide-constellation__dot--two" /><i className="guide-constellation__dot guide-constellation__dot--three" /><i className="guide-constellation__dot guide-constellation__dot--four" /></div>
        <div className="guide-hero__content"><p className="guide-pill"><span /> CURATED + LIVE RESEARCH · v1</p><div className="guide-powered"><span>POWERED BY</span><strong>KENNYCHU</strong><i /></div><h1>{c.heroTitle}</h1><p className="guide-hero__lede">{c.heroLede}</p><div className="guide-hero__actions"><Link className="guide-button guide-button--primary" href="/atlas">{c.start} <ArrowRight size={18} /></Link><a className="guide-button guide-button--ghost" href="#method">{c.how}</a></div></div>
        <p className="guide-scroll-cue"><span /> {c.scroll}</p>
      </section>

      <section className="guide-intro" id="idea"><div className="guide-intro__panel"><p className="guide-kicker guide-kicker--dark">{c.introKicker}</p><h2>{c.introTitle}</h2><p>{c.introBody}</p><div className="guide-intro__steps"><span><Search size={15} /> Search</span><span><Braces size={15} /> Synthesize</span><span><Network size={15} /> Connect</span><span><Sparkles size={15} /> Expand</span></div></div></section>

      <section className="guide-section guide-journeys" id="journeys"><div className="guide-section__heading"><div><p className="guide-kicker">{c.journeyKicker}</p><h2>{c.journeyTitle}</h2></div><p>{c.journeyBody}</p></div><div className="guide-journey-track">{journeys.map((journey) => { const text = journey[locale]; return <article className="guide-journey-card" key={journey.number}><div className="guide-journey-card__meta"><span>{journey.number}</span><span>{text.eyebrow}</span></div><MiniGraph labels={text.nodes} tone={journey.tone} /><div className="guide-journey-card__copy"><h3>{text.title}</h3><p>{text.copy}</p></div></article>; })}</div></section>

      <section className="guide-section guide-capabilities" id="capabilities"><div className="guide-section__heading"><div><p className="guide-kicker">{c.capabilityKicker}</p><h2>{c.capabilityTitle}</h2></div><p>{c.capabilityBody}</p></div><div className="guide-capability-grid">{capabilities.map(({ icon: Icon, tag, ...content }, index) => { const text = content[locale]; return <article className="guide-capability-card" key={tag}><div><span className={`guide-capability-card__icon guide-capability-card__icon--${index + 1}`}><Icon size={20} /></span><span className="guide-capability-card__tag">{tag}</span></div><h3>{text.title}</h3><p>{text.copy}</p></article>; })}</div></section>

      <section className="guide-method" id="method"><div className="guide-method__copy"><p className="guide-kicker guide-kicker--dark">{c.methodKicker}</p><h2>{c.methodTitle}</h2><p>{c.methodBody}</p><ol>{c.steps.map(([title, body], index) => <li key={title}><span>0{index + 1}</span><div><strong>{title}</strong><small>{body}</small></div></li>)}</ol></div><div aria-label={c.productAria} className="guide-product-frame"><div className="guide-product-frame__bar"><span /><span /><span /><b>Atlas Research</b></div><div className="guide-product-frame__body"><aside><i /><i /><i /><i /></aside><div className="guide-product-frame__map"><svg preserveAspectRatio="none" viewBox="0 0 600 420"><path d="M294 204 C215 120 171 143 112 116"/><path d="M306 204 C399 113 438 151 500 113"/><path d="M295 220 C209 290 171 268 108 318"/><path d="M309 220 C386 301 445 273 507 319"/></svg><span className="product-node product-node--center">{c.center}</span><span className="product-node product-node--one">{c.productNodes[0]}</span><span className="product-node product-node--two">{c.productNodes[1]}</span><span className="product-node product-node--three">{c.productNodes[2]}</span><span className="product-node product-node--four">{c.productNodes[3]}</span></div><aside className="guide-product-frame__detail"><i /><i /><i /></aside></div></div></section>

      <section className="guide-final"><div aria-hidden="true" className="guide-final__glow" /><p className="guide-kicker guide-kicker--dark">{c.finalKicker}</p><h2>{c.finalTitle}</h2><p>{c.finalBody}</p><Link className="guide-button guide-button--lime" href="/atlas">{c.enter} <MoveUpRight size={18} /></Link></section>
      <footer className="guide-footer"><div className="guide-brand"><AtlasMark /><span><strong>Atlas Research</strong><small>{c.footerTagline}</small></span></div><p>{c.footerLine}</p><Link href="/atlas">{c.footerOpen} <ArrowRight size={14} /></Link></footer>
    </main>
  );
}
