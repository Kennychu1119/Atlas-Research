import type { Metadata } from "next";
import "@xyflow/react/dist/style.css";
import "./globals.css";
import { LocaleProvider } from "@/i18n/locale-provider";

export const metadata: Metadata = {
  title: "Atlas Research · Map what matters",
  description: "Turn open questions into source-aware, interactive knowledge maps.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><LocaleProvider>{children}</LocaleProvider></body>
    </html>
  );
}
