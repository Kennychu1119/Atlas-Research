"use client";

import { AlertCircle, CheckCircle2, Download, FileJson, Image as ImageIcon, LoaderCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/i18n/locale-provider";

export type ExportScale = 1 | 2 | 3;
export type ExportBackground = "light" | "dark" | "transparent";
export type ExportStatus = { phase: "idle" | "working" | "success" | "error"; message: string };

type MapExportDialogProps = {
  isOpen: boolean;
  status: ExportStatus;
  onClose: () => void;
  onExportJson: () => void;
  onExportPng: (settings: { scale: ExportScale; background: ExportBackground }) => void;
};

export function MapExportDialog({ isOpen, status, onClose, onExportJson, onExportPng }: MapExportDialogProps) {
  const { locale } = useLocale();
  const [scale, setScale] = useState<ExportScale>(2);
  const [background, setBackground] = useState<ExportBackground>("light");
  const isWorking = status.phase === "working";
  const copy = locale === "zh" ? {
    title: "导出MAP",
    intro: "保存完整MAP，不受缩放或画布位置影响",
    png: "PNG 图片",
    pngBody: "包含全部节点、连线和关系标签",
    resolution: "分辨率",
    background: "背景",
    light: "浅色",
    dark: "深色",
    transparent: "透明",
    exportPng: "导出 PNG",
    json: "JSON 数据",
    jsonBody: "VERSION化完整图谱数据，等未来我更新v2后会支持导入",
    exportJson: "导出 JSON",
    close: "关闭导出窗口",
  } : {
    title: "Export MAP",
    intro: "Save the entire graph, independent of your current zoom or canvas position.",
    png: "PNG image",
    pngBody: "Includes every node, edge, and relationship label.",
    resolution: "Resolution",
    background: "Background",
    light: "Light",
    dark: "Dark",
    transparent: "Transparent",
    exportPng: "Export PNG",
    json: "JSON data",
    jsonBody: "A complete, versioned graph document ready for future import in my next version.",
    exportJson: "Export JSON",
    close: "Close export dialog",
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isWorking) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isWorking, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="atlas-export-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isWorking) onClose(); }}>
      <section aria-describedby="atlas-export-description" aria-labelledby="atlas-export-title" aria-modal="true" className="atlas-export-dialog" role="dialog">
        <div className="atlas-export-dialog__header">
          <div>
            <p className="atlas-export-dialog__eyebrow">ATLAS RESEARCH</p>
            <h2 id="atlas-export-title">{copy.title}</h2>
            <p id="atlas-export-description">{copy.intro}</p>
          </div>
          <button aria-label={copy.close} className="atlas-export-close" disabled={isWorking} onClick={onClose} type="button"><X size={17} /></button>
        </div>

        <div className="atlas-export-grid">
          <article className="atlas-export-card atlas-export-card--primary">
            <div className="atlas-export-card__title"><span><ImageIcon size={18} /></span><div><h3>{copy.png}</h3><p>{copy.pngBody}</p></div></div>
            <fieldset disabled={isWorking}>
              <legend>{copy.resolution}</legend>
              <div className="atlas-export-segments">
                {([1, 2, 3] as ExportScale[]).map((value) => <button aria-pressed={scale === value} key={value} onClick={() => setScale(value)} type="button">{value}x</button>)}
              </div>
            </fieldset>
            <fieldset disabled={isWorking}>
              <legend>{copy.background}</legend>
              <div className="atlas-export-backgrounds">
                {(["light", "dark", "transparent"] as ExportBackground[]).map((value) => <button aria-pressed={background === value} key={value} onClick={() => setBackground(value)} type="button"><i className={`atlas-export-swatch atlas-export-swatch--${value}`} />{copy[value]}</button>)}
              </div>
            </fieldset>
            <button className="atlas-export-action" disabled={isWorking} onClick={() => onExportPng({ scale, background })} type="button">{isWorking ? <LoaderCircle className="animate-spin" size={16} /> : <Download size={16} />}{copy.exportPng}</button>
          </article>

          <article className="atlas-export-card">
            <div className="atlas-export-card__title"><span><FileJson size={18} /></span><div><h3>{copy.json}</h3><p>{copy.jsonBody}</p></div></div>
            <div className="atlas-export-json-preview"><span>{"{"}</span><code>schemaVersion: 1<br />nodes · edges · sources</code><span>{"}"}</span></div>
            <button className="atlas-export-action atlas-export-action--secondary" disabled={isWorking} onClick={onExportJson} type="button"><Download size={16} />{copy.exportJson}</button>
          </article>
        </div>

        {status.phase !== "idle" && <div aria-live="polite" className={`atlas-export-status atlas-export-status--${status.phase}`}>
          {status.phase === "working" ? <LoaderCircle className="animate-spin" size={15} /> : status.phase === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{status.message}</span>
        </div>}
      </section>
    </div>,
    document.body,
  );
}
