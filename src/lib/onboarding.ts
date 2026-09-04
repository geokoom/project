import { useSyncExternalStore } from "react";

export type RiskOption = {
  label: string;
  score: number;
};

export type RiskQuestion = {
  id: string;
  question: string;
  options: RiskOption[];
};

export const riskQuestions: RiskQuestion[] = [
  {
    id: "experience",
    question: "투자 경험은 어느 정도인가요?",
    options: [
      { label: "투자 경험이 없어요", score: 1 },
      { label: "예/적금 위주로 해봤어요", score: 2 },
      { label: "펀드에 투자해본 적 있어요", score: 3 },
      { label: "주식/ETF 투자 경험이 있어요", score: 4 },
      { label: "5년 이상 다양한 자산에 투자해왔어요", score: 5 },
    ],
  },
  {
    id: "incomeRatio",
    question: "전체 자산 중 투자 가능 자금의 비중은 얼마나 되나요?",
    options: [
      { label: "10% 미만", score: 1 },
      { label: "10~20%", score: 2 },
      { label: "20~35%", score: 3 },
      { label: "35~50%", score: 4 },
      { label: "50% 이상", score: 5 },
    ],
  },
  {
    id: "lossReaction",
    question: "투자 원금에서 20% 손실이 발생하면 어떻게 하시겠어요?",
    options: [
      { label: "즉시 전량 매도한다", score: 1 },
      { label: "일부만 매도해 손실을 줄인다", score: 2 },
      { label: "지켜보며 반등을 기다린다", score: 3 },
      { label: "동요하지 않고 유지한다", score: 4 },
      { label: "저가 매수 기회로 보고 추가 매수한다", score: 5 },
    ],
  },
  {
    id: "priority",
    question: "투자에서 가장 중요하게 생각하는 것은?",
    options: [
      { label: "원금 보전이 최우선이다", score: 1 },
      { label: "손실을 최소화하고 싶다", score: 2 },
      { label: "안정성과 수익성의 균형을 원한다", score: 3 },
      { label: "다소 위험을 감수하더라도 수익을 원한다", score: 4 },
      { label: "높은 수익을 위해 큰 변동성도 감수할 수 있다", score: 5 },
    ],
  },
  {
    id: "marketShock",
    question: "시장이 한 달 새 15% 급락하면 심리적으로 어떤가요?",
    options: [
      { label: "매우 불안해서 잠을 못 잘 것 같다", score: 1 },
      { label: "불안하지만 버텨본다", score: 2 },
      { label: "예상 가능한 범위라고 생각한다", score: 3 },
      { label: "크게 신경 쓰지 않는다", score: 4 },
      { label: "오히려 기회로 여긴다", score: 5 },
    ],
  },
  {
    id: "preferredMix",
    question: "선호하는 포트폴리오 유형은?",
    options: [
      { label: "예금·채권 등 안전자산 위주", score: 1 },
      { label: "채권 비중이 높은 혼합형", score: 2 },
      { label: "주식과 채권을 절반씩 섞은 균형형", score: 3 },
      { label: "주식 비중이 높은 성장형", score: 4 },
      { label: "주식·성장자산 위주의 공격형", score: 5 },
    ],
  },
];

export const RISK_SCORE_MIN = riskQuestions.length * 1;
export const RISK_SCORE_MAX = riskQuestions.length * 5;

export type RiskGrade = "conservative" | "neutral" | "aggressive";

export function getRiskGrade(score: number): { grade: RiskGrade; label: string } {
  const range = RISK_SCORE_MAX - RISK_SCORE_MIN;
  const ratio = (score - RISK_SCORE_MIN) / range;
  if (ratio < 1 / 3) return { grade: "conservative", label: "보수적" };
  if (ratio < 2 / 3) return { grade: "neutral", label: "중립적" };
  return { grade: "aggressive", label: "공격적" };
}

/**
 * 설문 점수(정성 응답)를 위험회피계수 λ(정량 지표)로 변환한다.
 * 점수가 높을수록(공격적) λ는 낮아지고, 점수가 낮을수록(보수적) λ는 높아진다.
 * λ는 관행적으로 쓰이는 1(공격적)~10(보수적) 범위로 정규화한다.
 */
export function getRiskAversionCoefficient(score: number): number {
  const range = RISK_SCORE_MAX - RISK_SCORE_MIN;
  const ratio = (score - RISK_SCORE_MIN) / range;
  const lambda = 10 - ratio * 9;
  return Math.round(lambda * 10) / 10;
}

export function formatKRW(amount: number): string {
  return amount.toLocaleString("ko-KR");
}

const ONBOARDING_COMPLETED_KEY = "quantfolio_onboarding_completed";

export function hasCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ONBOARDING_COMPLETED_KEY) === "true";
}

export function markOnboardingCompleted(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, "true");
}

export type OnboardingProfile = {
  riskScore: number;
  targetReturn: number;
  investmentHorizon: number;
  initialAmount: number;
  hasMonthlyContribution: boolean;
  monthlyAmount: number;
};

const ONBOARDING_PROFILE_KEY = "quantfolio_onboarding_profile";

export function saveOnboardingProfile(profile: OnboardingProfile): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ONBOARDING_PROFILE_KEY, JSON.stringify(profile));
}

let cachedProfileRaw: string | null = null;
let cachedProfile: OnboardingProfile | null = null;

export function getOnboardingProfile(): OnboardingProfile | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(ONBOARDING_PROFILE_KEY);
  if (raw !== cachedProfileRaw) {
    cachedProfileRaw = raw;
    try {
      cachedProfile = raw ? (JSON.parse(raw) as OnboardingProfile) : null;
    } catch {
      cachedProfile = null;
    }
  }
  return cachedProfile;
}

function subscribeToOnboardingProfile(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function useOnboardingProfile(): OnboardingProfile | null {
  return useSyncExternalStore(
    subscribeToOnboardingProfile,
    getOnboardingProfile,
    () => null
  );
}
