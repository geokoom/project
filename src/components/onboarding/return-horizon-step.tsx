type ReturnHorizonStepProps = {
  targetReturn: number;
  onTargetReturnChange: (value: number) => void;
  investmentHorizon: number;
  onInvestmentHorizonChange: (value: number) => void;
};

export function ReturnHorizonStep({
  targetReturn,
  onTargetReturnChange,
  investmentHorizon,
  onInvestmentHorizonChange,
}: ReturnHorizonStepProps) {
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">
          목표 수익률과 투자 기간
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          희망하는 연 목표 수익률과 투자를 유지할 기간을 알려주세요.
        </p>
      </div>

      <div>
        <div className="mb-3 flex items-end justify-between">
          <label htmlFor="targetReturn" className="text-sm font-medium text-neutral-700">
            목표 수익률 (연)
          </label>
          <span className="text-2xl font-bold text-neutral-900">
            {targetReturn}
            <span className="ml-0.5 text-base font-semibold">%</span>
          </span>
        </div>
        <input
          id="targetReturn"
          type="range"
          min={1}
          max={15}
          step={0.5}
          value={targetReturn}
          onChange={(e) => onTargetReturnChange(Number(e.target.value))}
          className="w-full accent-neutral-900"
        />
        <div className="mt-1 flex justify-between text-xs text-neutral-400">
          <span>1% (안정)</span>
          <span>15% (공격적)</span>
        </div>
      </div>

      <div>
        <label htmlFor="investmentHorizon" className="text-sm font-medium text-neutral-700">
          투자 기간
        </label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="investmentHorizon"
            type="number"
            min={1}
            max={40}
            value={investmentHorizon}
            onChange={(e) => onInvestmentHorizonChange(Number(e.target.value))}
            className="w-28 rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900"
          />
          <span className="text-sm text-neutral-500">년</span>
        </div>
      </div>
    </div>
  );
}
