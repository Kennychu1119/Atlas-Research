import type { AtlasNode, AtlasTopic, NodeKind, TopicId } from "@/types/atlas";
import type { CSSProperties } from "react";

const kindColors: Record<NodeKind, string> = {
  question: "#b7a5ff",
  concept: "#72e1c2",
  evidence: "#7db8ff",
  debate: "#ffb870",
  note: "#8aa1bb",
};

function node(
  id: string,
  title: string,
  summary: string,
  kind: NodeKind,
  x: number,
  y: number,
  readingTime: string,
): AtlasNode {
  return {
    id,
    type: "knowledge",
    position: { x, y },
    data: { title, summary, kind, readingTime, origin: "curated" },
    style: { "--node-accent": kindColors[kind] } as CSSProperties,
  };
}

const topics: AtlasTopic[] = [
  {
    id: "economic-growth",
    title: "Economic growth",
    eyebrow: "Systems & society",
    description: "How innovation, institutions, and productivity shape long-run prosperity.",
    accent: "#72e1c2",
    nodes: [
      node("growth-question", "Why do economies grow?", "A map of the forces that compound prosperity over generations.", "question", 390, 190, "4 min"),
      node("productivity", "Productivity", "Output per hour worked; the durable engine behind rising living standards.", "concept", 115, 70, "5 min"),
      node("institutions", "Institutions", "Rules and incentives that make investment, exchange, and experimentation possible.", "concept", 640, 55, "6 min"),
      node("innovation", "Innovation", "New ideas become useful when they diffuse through firms, markets, and habits.", "evidence", 120, 355, "7 min"),
      node("distribution", "Who benefits?", "Growth can raise averages while its gains remain unevenly shared.", "debate", 650, 350, "6 min"),
    ],
    edges: [
      { id: "g1", source: "growth-question", target: "productivity" },
      { id: "g2", source: "growth-question", target: "institutions" },
      { id: "g3", source: "productivity", target: "innovation" },
      { id: "g4", source: "institutions", target: "distribution" },
      { id: "g5", source: "innovation", target: "distribution" },
    ],
  },
  {
    id: "ai-and-work",
    title: "AI and work",
    eyebrow: "Technology & labor",
    description: "A guided view of automation, augmentation, skills, and the choices around them.",
    accent: "#7db8ff",
    nodes: [
      node("ai-question", "How will AI reshape work?", "A question about tasks, not simply whole occupations.", "question", 390, 190, "4 min"),
      node("tasks", "Tasks, not jobs", "Most roles combine activities with very different automation potential.", "concept", 100, 65, "5 min"),
      node("augmentation", "Augmentation", "Tools can expand judgment and throughput when humans remain in the loop.", "concept", 650, 55, "6 min"),
      node("skills", "Skill transitions", "Training, mobility, and job design influence who can capture new opportunities.", "evidence", 110, 355, "7 min"),
      node("governance", "The social bargain", "Policy and organizational choices shape security, power, and dignity at work.", "debate", 650, 350, "6 min"),
    ],
    edges: [
      { id: "a1", source: "ai-question", target: "tasks" },
      { id: "a2", source: "ai-question", target: "augmentation" },
      { id: "a3", source: "tasks", target: "skills" },
      { id: "a4", source: "augmentation", target: "governance" },
      { id: "a5", source: "skills", target: "governance" },
    ],
  },
  {
    id: "human-dreaming",
    title: "Human dreaming",
    eyebrow: "Mind & consciousness",
    description: "What dreams may reveal about memory, emotion, perception, and the sleeping brain.",
    accent: "#b7a5ff",
    nodes: [
      node("dream-question", "Why do we dream?", "Competing explanations begin with the brain’s activity during sleep.", "question", 390, 190, "4 min"),
      node("rem", "REM sleep", "A sleep stage with distinctive neural activity and frequent vivid dreaming.", "concept", 110, 65, "5 min"),
      node("memory", "Memory processing", "Dreaming may help connect, rehearse, or reorganize recent experience.", "concept", 650, 55, "6 min"),
      node("emotion", "Emotion & simulation", "Dreams often intensify social and emotional concerns from waking life.", "evidence", 105, 355, "7 min"),
      node("meaning", "Meaning-making", "Personal interpretation can matter without making dreams a coded forecast.", "debate", 655, 350, "6 min"),
    ],
    edges: [
      { id: "d1", source: "dream-question", target: "rem" },
      { id: "d2", source: "dream-question", target: "memory" },
      { id: "d3", source: "rem", target: "emotion" },
      { id: "d4", source: "memory", target: "meaning" },
      { id: "d5", source: "emotion", target: "meaning" },
    ],
  },
  {
    id: "origin-of-life",
    title: "Origin of life",
    eyebrow: "Deep history",
    description: "A set of live questions about how chemistry became evolution on the early Earth.",
    accent: "#ffb870",
    nodes: [
      node("life-question", "How did life begin?", "No single answer yet—only promising pathways and hard constraints.", "question", 390, 190, "4 min"),
      node("chemistry", "Prebiotic chemistry", "Simple molecules can assemble into increasingly complex compounds under the right conditions.", "concept", 95, 65, "6 min"),
      node("information", "Information & replication", "Inheritance requires a system that can copy with variation.", "concept", 650, 55, "6 min"),
      node("cells", "Protocells", "Compartments may have helped chemical networks persist and evolve.", "evidence", 100, 355, "7 min"),
      node("unknowns", "Open unknowns", "The evidence is incomplete, and multiple routes may have been possible.", "debate", 655, 350, "5 min"),
    ],
    edges: [
      { id: "o1", source: "life-question", target: "chemistry" },
      { id: "o2", source: "life-question", target: "information" },
      { id: "o3", source: "chemistry", target: "cells" },
      { id: "o4", source: "information", target: "unknowns" },
      { id: "o5", source: "cells", target: "unknowns" },
    ],
  },
];

export const atlasTopics = topics;

export function getTopic(id: TopicId): AtlasTopic {
  return atlasTopics.find((topic) => topic.id === id) ?? atlasTopics[0];
}
