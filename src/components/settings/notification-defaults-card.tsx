"use client";

import { useRebalancingSettings } from "@/hooks/use-rebalancing-settings";
import type { AlertFrequency } from "@/lib/rebalancing";

export function NotificationDefaultsCard() {
  const { settings, updateSettings } = useRebalancingSettings();

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
      <h2 className="text-base font-semibold text-neutral-900">리밸런싱 알림 기본값</h2>
      <p className="mt-1 text-sm text-neutral-500">
        이탈 감지 점검 주기와 알림 채널의 기본값이에요. 리밸런싱 페이지의 알림 설정과 함께
        저장돼요.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          {(
            [
              { value: "daily", label: "일간" },
              { value: "weekly", label: "주간" },
            ] as { value: AlertFrequency; label: string }[]
          ).map((opt) => (
            <label key={opt.value} className="flex items-center gap-1.5 text-sm text-neutral-600">
              <input
                type="radio"
                name="settingsAlertFrequency"
                checked={settings.alertFrequency === opt.value}
                onChange={() => updateSettings({ alertFrequency: opt.value })}
                className="h-4 w-4 text-neutral-900 focus:ring-neutral-900"
              />
              {opt.label} 점검
            </label>
          ))}
        </div>
        <span className="text-neutral-300">|</span>
        <label className="flex items-center gap-1.5 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={settings.alertEmail}
            onChange={(e) => updateSettings({ alertEmail: e.target.checked })}
            className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
          />
          이메일
        </label>
        <label className="flex items-center gap-1.5 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={settings.alertPush}
            onChange={(e) => updateSettings({ alertPush: e.target.checked })}
            className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
          />
          푸시
        </label>
      </div>
      <p className="mt-3 text-xs text-neutral-400">
        실제 발송에는 서버 이메일/푸시 연동이 필요해요 — 연동 전까지는 설정만 저장돼요.
      </p>
    </div>
  );
}
