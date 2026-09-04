import { riskQuestions } from "@/lib/onboarding";

type RiskSurveyStepProps = {
  answers: Record<string, number>;
  onAnswer: (questionId: string, score: number) => void;
};

export function RiskSurveyStep({ answers, onAnswer }: RiskSurveyStepProps) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">위험 선호도 설문</h2>
        <p className="mt-1 text-sm text-neutral-500">
          투자 성향에 가장 가까운 답변을 골라주세요. {riskQuestions.length}개 문항으로
          보수적/중립적/공격적 등급을 산출해요.
        </p>
      </div>

      <div className="flex flex-col gap-7">
        {riskQuestions.map((q, index) => (
          <div key={q.id}>
            <p className="mb-3 text-sm font-medium text-neutral-800">
              {index + 1}. {q.question}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {q.options.map((option) => {
                const isSelected = answers[q.id] === option.score;
                return (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => onAnswer(q.id, option.score)}
                    className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors sm:text-center ${
                      isSelected
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
