const steps = ["Korpa", "Podaci", "Dostava", "Plaćanje"] as const;

export function CheckoutSteps({ activeStep = 1, onChange }: { activeStep?: number; onChange?: (step: number) => void }) {
  return (
    <div className="checkout-steps" aria-label="Koraci poručivanja">
      {steps.map((label, index) => {
        const step = index + 1;
        const active = step === activeStep;
        const complete = step < activeStep;
        return (
          <div key={label} className="checkout-step-wrap">
            <button
              type="button"
              onClick={() => onChange?.(step)}
              className={`checkout-step ${active ? "is-active" : ""} ${complete ? "is-complete" : ""}`}
              aria-current={active ? "step" : undefined}
            >
              <span className="checkout-step-dot">{step}</span>
              <span className="checkout-step-label">{label}</span>
            </button>
            {index < steps.length - 1 ? <span className="checkout-step-line" aria-hidden="true" /> : null}
          </div>
        );
      })}
    </div>
  );
}
