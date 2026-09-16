"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DocIcon,
  FlaskIcon,
  GearIcon,
  HomeIcon,
  PieIcon,
  ScaleIcon,
} from "@/components/dashboard/nav-icons";
import type { ComponentType, SVGProps } from "react";
import { logout } from "@/app/actions/auth";

type SidebarUser = { id: number; fullName: string; email: string } | null;

type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "홈", description: "상태 요약, 진입점", icon: HomeIcon },
  {
    href: "/recommend",
    label: "포트폴리오 추천",
    description: "신규 설계 · 재설계",
    icon: PieIcon,
  },
  {
    href: "/rebalancing",
    label: "리밸런싱",
    description: "이탈 모니터링 · 실행",
    icon: ScaleIcon,
  },
  {
    href: "/backtest",
    label: "백테스트",
    description: "검증 · 시뮬레이션",
    icon: FlaskIcon,
  },
  { href: "/reports", label: "분석 리포트", description: "심층 통계 뷰", icon: DocIcon },
  { href: "/settings", label: "설정", description: "프로필 · 알림 · 연동", icon: GearIcon },
];

export function Sidebar({ user }: { user?: SidebarUser }) {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-neutral-200 bg-white/80 backdrop-blur md:h-screen md:w-72 md:border-b-0 md:border-r md:sticky md:top-0">
      <div className="px-5 py-6">
        <Link
          href="/"
          className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-lg font-extrabold tracking-tight text-transparent"
        >
          QUANTFOLIO
        </Link>
      </div>
      <nav className="flex flex-1 flex-row gap-1 overflow-x-auto px-3 pb-4 md:flex-col md:overflow-visible md:pb-6">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-start gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors md:shrink ${
                isActive
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" />
              <span className="flex flex-col whitespace-nowrap md:whitespace-normal">
                <span className="font-medium">{item.label}</span>
                <span
                  className={`hidden text-xs md:block ${
                    isActive ? "text-neutral-300" : "text-neutral-400"
                  }`}
                >
                  {item.description}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
      {user && (
        <div className="flex items-center justify-between gap-3 border-t border-neutral-200 px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-neutral-900">{user.fullName}</p>
            <p className="truncate text-xs text-neutral-500">{user.email}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              로그아웃
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
