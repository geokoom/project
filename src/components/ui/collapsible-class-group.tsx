"use client";

import { useState, type ReactNode } from "react";
import { CLASS_COLORS, CLASS_LABELS, type AssetClass } from "@/lib/recommendation";

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type CollapsibleClassGroupProps = {
  assetClass: AssetClass;
  subtitle?: ReactNode;
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
};

/** 자산군 헤더를 접었다 펼 수 있는 공통 컨테이너. 5개 자산군을 기본으로 보여주고,
 * 그 안의 개별 종목(최대 5개)은 펼쳤을 때만 렌더링한다. */
export function CollapsibleClassGroup({
  assetClass,
  subtitle,
  summary,
  children,
  defaultOpen = false,
}: CollapsibleClassGroupProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-neutral-100">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: CLASS_COLORS[assetClass] }}
          />
          <span className="font-medium text-neutral-900">{CLASS_LABELS[assetClass]}</span>
          {subtitle && <span className="shrink-0 text-xs text-neutral-400">{subtitle}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {summary}
          <ChevronIcon
            className={`h-4 w-4 text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </span>
      </button>
      {isOpen && (
        <div className="overflow-x-auto border-t border-neutral-100 px-4 pb-3 pt-1">{children}</div>
      )}
    </div>
  );
}
