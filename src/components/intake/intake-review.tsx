
type Props = {
  assumptions: readonly string[];
  warnings: readonly string[];
};

/** Moves focus to the heading when the review appears, so screen-reader and keyboard users land on it. */
function focusOnMount(node: HTMLHeadingElement | null) {
  node?.focus();
}

/** Shown after intake: what was read, what was assumed, and what to check. */
export function IntakeReview({ assumptions, warnings }: Props) {
  return (
    <section
      aria-labelledby="intake-review-title"
      className="space-y-3 rounded-lg border border-amber-400 bg-amber-50 p-4 text-slate-900"
    >
      <h3
        id="intake-review-title"
        ref={focusOnMount}
        tabIndex={-1}
        className="text-base font-semibold outline-none"
      >
        Check what we read
      </h3>
      <p className="text-sm leading-6">
        Fields marked <strong>Inferred</strong> are estimates, not numbers you
        gave us. Edit anything that looks wrong, then press Calculate savings.
        No cost is worked out until you do.
      </p>
      {warnings.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}
      {assumptions.length > 0 ? (
        <div>
          <p className="text-sm font-medium">Assumptions we made</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            {assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
