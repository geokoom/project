import Link from "next/link";
import {
  RISK_SCORE_MAX,
  RISK_SCORE_MIN,
  formatKRW,
  getRiskAversionCoefficient,
  getRiskGrade,
  type RiskGrade,
} from "@/lib/onboarding";

const GRADE_STYLES: Record<RiskGrade, string> = {
  conservative: "bg-sky-100 text-sky-700",
  neutral: "bg-amber-100 text-amber-700",
  aggressive: "bg-rose-100 text-rose-700",
};

type ResultSummaryProps = {
  riskScore: number;
  targetReturn: number;
  investmentHorizon: number;
  initialAmount: number;
  hasMonthlyContribution: boolean;
  monthlyAmount: number;
  saveStatus: "saving" | "error" | "done";
  saveErrorMessage: string;
  onRetry: () => void;
};

export function ResultSummary({
  riskScore,
  targetReturn,
  investmentHorizon,
  initialAmount,
  hasMonthlyContribution,
  monthlyAmount,
  saveStatus,
  saveErrorMessage,
  onRetry,
}: ResultSummaryProps) {
  const { grade, label } = getRiskGrade(riskScore);
  const lambda = getRiskAversionCoefficient(riskScore);
  const scoreRatio = ((riskScore - RISK_SCORE_MIN) / (RISK_SCORE_MAX - RISK_SCORE_MIN)) * 100;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">투자자 프로파일 요약</h2>
        <p className="mt-1 text-sm text-neutral-500">
          입력하신 내용을 바탕으로 투자 성향을 정량화했어요. 이 값이 다음 단계인 포트폴리오
          추천의 입력값으로 사용돼요.
        </p>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-neutral-600">위험 성향 등급</span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${GRADE_STYLES[grade]}`}
          >
            {label}
          </span>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-amber-500 to-rose-500"
            style={{ width: `${scoreRatio}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-neutral-400">
          <span>보수적</span>
          <span>중립적</span>
          <span>공격적</span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-neutral-200 pt-5 text-sm">
          <div>
            <dt className="text-neutral-500">설문 점수</dt>
            <dd className="mt-0.5 font-semibold text-neutral-900">
              {riskScore} / {RISK_SCORE_MAX}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">위험회피계수 (λ)</dt>
            <dd className="mt-0.5 font-semibold text-neutral-900">{lambda}</dd>
          </div>
        </dl>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">목표 수익률</dt>
          <dd className="mt-1 text-lg font-bold text-neutral-900">{targetReturn}%</dd>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">투자 기간</dt>
          <dd className="mt-1 text-lg font-bold text-neutral-900">{investmentHorizon}년</dd>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">초기 투자금</dt>
          <dd className="mt-1 text-lg font-bold text-neutral-900">
            {formatKRW(initialAmount)}원
          </dd>
        </div>
      </dl>

      {hasMonthlyContribution && (
        <div className="rounded-xl border border-neutral-200 p-4 text-sm">
          <span className="text-neutral-500">월 적립액</span>{" "}
          <span className="font-semibold text-neutral-900">
            {formatKRW(monthlyAmount)}원 / 월
          </span>
        </div>
      )}

      {saveStatus === "saving" && (
        <div className="w-full rounded-lg bg-neutral-100 px-4 py-2.5 text-center text-sm text-neutral-500">
          프로필 저장 중...
        </div>
      )}
      {saveStatus === "error" && (
        <div className="flex flex-col gap-2">
          <p className="text-center text-xs text-rose-500">{saveErrorMessage}</p>
          <button
            type="button"
            onClick={onRetry}
            className="block w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            다시 시도
          </button>
        </div>
      )}
      {saveStatus === "done" && (
        <Link
          href="/recommend"
          className="block w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          포트폴리오 추천 받기
        </Link>
      )}
    </div>
  );
}
