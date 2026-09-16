import Link from "next/link";
import { getUser } from "@/lib/dal";
import { getOnboardingProfile } from "@/app/actions/onboarding";
import { logout } from "@/app/actions/auth";
import { getRiskGrade, getRiskAversionCoefficient } from "@/lib/onboarding";
import { NotificationDefaultsCard } from "@/components/settings/notification-defaults-card";

export default async function SettingsPage() {
  const [user, profile] = await Promise.all([getUser(), getOnboardingProfile()]);
  const grade = profile ? getRiskGrade(profile.riskScore) : null;
  const lambda = profile ? getRiskAversionCoefficient(profile.riskScore) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">설정</h1>
        <p className="text-sm text-neutral-500">
          계정 정보, 위험 프로필, 리밸런싱 알림 기본값을 관리해요.
        </p>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">계정 정보</h2>
        {user && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-neutral-500">이름</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{user.fullName}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">이메일</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{user.email}</dd>
              </div>
            </dl>
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                로그아웃
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-neutral-900">위험 선호도</h2>
        {profile && grade && lambda !== null ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-neutral-500">등급</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{grade.label}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">위험회피계수 (λ)</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{lambda}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">목표 수익률</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{profile.targetReturn}%</dd>
              </div>
            </dl>
            <Link
              href="/onboarding"
              className="shrink-0 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
            >
              재설문 시작하기
            </Link>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-neutral-500">아직 완료한 위험 선호도 설문이 없어요.</p>
            <Link
              href="/onboarding"
              className="shrink-0 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              설문 시작하기
            </Link>
          </div>
        )}
      </div>

      <NotificationDefaultsCard />
    </div>
  );
}
