import type { AtlasNodeData, AtlasTopic } from "@/types/atlas";
import type { Locale } from "@/i18n/locale-provider";

const topics: Record<string, { title: string; eyebrow: string; description: string }> = {
  "economic-growth": { title: "经济增长", eyebrow: "系统与社会", description: "创新、制度与生产力如何塑造长期繁荣。" },
  "ai-and-work": { title: "AI 与工作", eyebrow: "技术与劳动", description: "从自动化、增强、技能与社会选择理解工作的未来。" },
  "human-dreaming": { title: "人类梦境", eyebrow: "心智与意识", description: "梦如何连接记忆、情绪、感知与睡眠中的大脑。" },
  "origin-of-life": { title: "生命起源", eyebrow: "深层历史", description: "早期地球上的化学如何走向能够演化的生命系统。" },
};

const nodes: Record<string, { title: string; summary: string }> = {
  "growth-question": { title: "经济为何增长？", summary: "一张关于繁荣如何跨越世代持续积累的关系图。" },
  productivity: { title: "生产力", summary: "单位工时产出，是生活水平长期提高的核心引擎。" },
  institutions: { title: "制度", summary: "让投资、交换与试验成为可能的规则和激励。" },
  innovation: { title: "创新", summary: "新思想通过企业、市场与习惯扩散后，才真正产生价值。" },
  distribution: { title: "谁会受益？", summary: "增长可能提高平均水平，但收益并不总是均匀分配。" },
  "ai-question": { title: "AI 将如何重塑工作？", summary: "这是关于具体任务的问题，而不只是整个职业。" },
  tasks: { title: "任务，而非岗位", summary: "多数职业包含自动化潜力完全不同的多种活动。" },
  augmentation: { title: "人机增强", summary: "当人仍参与判断时，工具可以扩展判断力和工作效率。" },
  skills: { title: "技能转型", summary: "培训、流动性和岗位设计决定谁能抓住新机会。" },
  governance: { title: "新的社会契约", summary: "政策与组织选择塑造工作的安全、权力与尊严。" },
  "dream-question": { title: "我们为什么做梦？", summary: "不同解释都从睡眠期间的大脑活动开始。" },
  rem: { title: "快速眼动睡眠", summary: "一种具有独特神经活动、常伴随生动梦境的睡眠阶段。" },
  memory: { title: "记忆处理", summary: "梦可能帮助连接、演练或重新组织近期经历。" },
  emotion: { title: "情绪与模拟", summary: "梦常会强化清醒生活中的社会与情绪议题。" },
  meaning: { title: "意义建构", summary: "个人解释可以有意义，但不代表梦是编码后的预言。" },
  "life-question": { title: "生命如何开始？", summary: "尚无唯一答案，只有有希望的路径与艰难约束。" },
  chemistry: { title: "前生物化学", summary: "在合适条件下，简单分子可以组装成日益复杂的化合物。" },
  information: { title: "信息与复制", summary: "遗传需要一种能够复制并产生变异的系统。" },
  cells: { title: "原始细胞", summary: "区隔结构可能帮助化学网络持续存在并发生演化。" },
  unknowns: { title: "开放问题", summary: "证据仍不完整，生命可能通过多条路径出现。" },
};

export function localizedTopicCopy(topic: AtlasTopic, locale: Locale) {
  if (locale === "en" || topic.isResearch) return { title: topic.title, eyebrow: topic.eyebrow, description: topic.description };
  return topics[topic.id] ?? { title: topic.title, eyebrow: topic.eyebrow, description: topic.description };
}

export function localizedNodeCopy(id: string, data: AtlasNodeData, locale: Locale) {
  if (locale === "en" || data.origin !== "curated" || data.userEdited) return { title: data.title, summary: data.summary };
  return nodes[id] ?? { title: data.title, summary: data.summary };
}

export function localizedReadingTime(readingTime: string, locale: Locale) {
  if (locale === "en") return readingTime;
  return readingTime.replace(/\s*min$/i, " 分钟");
}

export const curatedTranslationIds = { topics: Object.keys(topics), nodes: Object.keys(nodes) };
