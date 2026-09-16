"use client";

import { useState } from "react";

export function ReportExportButtons({ targetId }: { targetId: string }) {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState("");

  async function handleExportImage() {
    const node = document.getElementById(targetId);
    if (!node) return;
    setIsExporting(true);
    setError("");
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(node, { backgroundColor: "#ffffff", pixelRatio: 2 });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `quantfolio-report-${new Date().toISOString().slice(0, 10)}.png`;
      link.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : "이미지로 내보내지 못했어요.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="no-print flex flex-col items-end gap-1.5">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleExportImage}
          disabled={isExporting}
          className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
        >
          {isExporting ? "저장 중..." : "이미지로 저장"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          PDF로 저장
        </button>
      </div>
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
}
