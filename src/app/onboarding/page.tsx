"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { RiskSurveyStep } from "@/components/onboarding/risk-survey-step";
import { ReturnHorizonStep } from "@/components/onboarding/return-horizon-step";
import { AmountStep } from "@/components/onboarding/amount-step";
import { ResultSummary } from "@/components/onboarding/result-summary";
import { riskQuestions } from "@/lib/onboarding";
import { saveOnboardingProfile } from "@/app/actions/onboarding";

const STEP_LABELS = ["위험 선호도", "수익률·기간", "투자 금액", "결과 확인"];

export default function OnboardingPage() {
  const [step, setStep] = useState(1);

  const [riskAnswers, setRiskAnswers] = useState<Record<string, number>>({});
  const [targetReturn, setTargetReturn] = useState(6);
  const [investmentHorizon, setInvestmentHorizon] = useState(5);
  const [initialAmount, setInitialAmount] = useState(0);
  const [hasMonthlyContribution, setHasMonthlyContribution] = useState(false);
  const [monthlyAmount, setMonthlyAmount] = useState(0);

  const riskScore = Object.values(riskAnswers).reduce((sum, v) => sum + v, 0);
  const isStep1Valid = Object.keys(riskAnswers).length === riskQuestions.length;
  const isStep3Valid = initialAmount > 0 && (!hasMonthlyContribution || monthlyAmount > 0);

  const [saveStatus, setSaveStatus] = useState<"saving" | "error" | "done">("saving");
  const [saveErrorMessage, setSaveErrorMessage] = useState("");
  const [saveAttempt, setSaveAttempt] = useState(0);

  useEffect(() => {
    if (step !== 4) return;
    let cancelled = false;

    async function persist() {
      setSaveStatus("saving");
      setSaveErrorMessage("");
      try {
        await saveOnboardingProfile({
          riskScore,
          targetReturn,
          investmentHorizon,
          initialAmount,
          hasMonthlyContribution,
          monthlyAmount,
        });
        if (!cancelled) setSaveStatus("done");
      } catch (err) {
        if (!cancelled) {
          setSaveStatus("error");
          setSaveErrorMessage(
            err instanceof Error ? err.message : "프로필을 저장하지 못했어요. 다시 시도해주세요."
          );
        }
      }
    }

    persist();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, saveAttempt]);

  function handleAnswer(questionId: string, score: number) {
    setRiskAnswers((prev) => ({ ...prev, [questionId]: score }));
  }

  function goNext() {
    setStep((s) => Math.min(s + 1, STEP_LABELS.length));
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 1));
  }

  const canGoNext =
    (step === 1 && isStep1Valid) || (step === 2 && true) || (step === 3 && isStep3Valid);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden px-4 py-16">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 60% 50% at 50% 30%, black 40%, transparent 100%)",
          }}
        />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-400/30 blur-3xl" />
        <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-xl font-extrabold tracking-tight text-transparent"
          >
            QUANTFOLIO
          </Link>
        </div>

        <ProgressSteps steps={STEP_LABELS} currentStep={step} />

        <div className="rounded-2xl border border-neutral-200 bg-white/80 p-8 shadow-sm backdrop-blur">
          {step === 1 && (
            <RiskSurveyStep answers={riskAnswers} onAnswer={handleAnswer} />
          )}
          {step === 2 && (
            <ReturnHorizonStep
              targetReturn={targetReturn}
              onTargetReturnChange={setTargetReturn}
              investmentHorizon={investmentHorizon}
              onInvestmentHorizonChange={setInvestmentHorizon}
            />
          )}
          {step === 3 && (
            <AmountStep
              initialAmount={initialAmount}
              onInitialAmountChange={setInitialAmount}
              hasMonthlyContribution={hasMonthlyContribution}
              onHasMonthlyContributionChange={setHasMonthlyContribution}
              monthlyAmount={monthlyAmount}
              onMonthlyAmountChange={setMonthlyAmount}
            />
          )}
          {step === 4 && (
            <ResultSummary
              riskScore={riskScore}
              targetReturn={targetReturn}
              investmentHorizon={investmentHorizon}
              initialAmount={initialAmount}
              hasMonthlyContribution={hasMonthlyContribution}
              monthlyAmount={monthlyAmount}
              saveStatus={saveStatus}
              saveErrorMessage={saveErrorMessage}
              onRetry={() => setSaveAttempt((n) => n + 1)}
            />
          )}

          {step !== 4 && (
            <div className="mt-10 flex items-center justify-between">
              <button
                type="button"
                onClick={goBack}
                disabled={step === 1}
                className="rounded-lg px-4 py-2.5 text-sm font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-0"
              >
                이전
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={!canGoNext}
                className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
              >
                {step === 3 ? "결과 확인하기" : "다음"}
              </button>
            </div>
          )}

          {step === 4 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm font-medium text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
              >
                처음부터 다시 설정하기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
