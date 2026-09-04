import { formatKRW } from "@/lib/onboarding";

type AmountStepProps = {
  initialAmount: number;
  onInitialAmountChange: (value: number) => void;
  hasMonthlyContribution: boolean;
  onHasMonthlyContributionChange: (value: boolean) => void;
  monthlyAmount: number;
  onMonthlyAmountChange: (value: number) => void;
};

function parseDigits(value: string): number {
  const digitsOnly = value.replace(/[^0-9]/g, "");
  return digitsOnly ? Number(digitsOnly) : 0;
}

export function AmountStep({
  initialAmount,
  onInitialAmountChange,
  hasMonthlyContribution,
  onHasMonthlyContributionChange,
  monthlyAmount,
  onMonthlyAmountChange,
}: AmountStepProps) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">투자 가능 금액</h2>
        <p className="mt-1 text-sm text-neutral-500">
          처음 투자할 금액과 정기적으로 적립할 계획이 있는지 알려주세요.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="initialAmount" className="text-sm font-medium text-neutral-700">
          초기 투자금
        </label>
        <div className="relative">
          <input
            id="initialAmount"
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={initialAmount ? formatKRW(initialAmount) : ""}
            onChange={(e) => onInitialAmountChange(parseDigits(e.target.value))}
            className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 pr-10 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-neutral-400">
            원
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
          <input
            type="checkbox"
            checked={hasMonthlyContribution}
            onChange={(e) => onHasMonthlyContributionChange(e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
          />
          매월 정기적으로 적립할 예정이에요
        </label>

        {hasMonthlyContribution && (
          <div className="relative mt-2">
            <input
              id="monthlyAmount"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={monthlyAmount ? formatKRW(monthlyAmount) : ""}
              onChange={(e) => onMonthlyAmountChange(parseDigits(e.target.value))}
              className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 pr-16 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-neutral-400">
              원/월
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
