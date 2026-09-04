type ProgressStepsProps = {
  steps: string[];
  currentStep: number;
};

export function ProgressSteps({ steps, currentStep }: ProgressStepsProps) {
  return (
    <div className="mx-auto mb-10 flex w-full max-w-xl items-center">
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const isCompleted = stepNumber < currentStep;
        const isActive = stepNumber === currentStep;
        return (
          <div key={step} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                  isCompleted
                    ? "bg-neutral-900 text-white"
                    : isActive
                      ? "bg-neutral-900 text-white ring-4 ring-neutral-900/15"
                      : "bg-neutral-100 text-neutral-400"
                }`}
              >
                {isCompleted ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  stepNumber
                )}
              </div>
              <span
                className={`whitespace-nowrap text-xs font-medium ${
                  isActive ? "text-neutral-900" : "text-neutral-400"
                }`}
              >
                {step}
              </span>
            </div>
            {stepNumber !== steps.length && (
              <div
                className={`mx-2 mb-5 h-px flex-1 ${
                  isCompleted ? "bg-neutral-900" : "bg-neutral-200"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
