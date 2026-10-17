import type { Metadata } from "next";
import { AtlasShell } from "@/components/atlas-shell";

export const metadata: Metadata = {
  title: "Knowledge Map · Atlas Research",
  description: "Research a question, inspect its sources, and shape an interactive knowledge map.",
};

export default function AtlasPage() {
  return <AtlasShell />;
}
