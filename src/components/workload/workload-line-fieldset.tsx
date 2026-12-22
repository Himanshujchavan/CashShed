import { Button } from "@/components/ui/button";
import {
  MAX_INPUT_TOKENS,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  QUALITY_REQUIREMENTS,
  QualityRequirementSchema,
  TASK_TYPES,
  TaskTypeSchema,
  type WorkloadDraftLine,
} from "@/lib/schemas/workload";
import { taskLabel } from "@/lib/report/format";
import { Field, NumberField, SelectField, controlClassName } from "./form-field";
import { fieldDomId, type LineFieldErrors } from "./field-errors";
import { modelProviders, modelsForProvider } from "./model-options";
import { inputTokensChange } from "./workload-draft";

const QUALITY_LABELS: Readonly<Record<(typeof QUALITY_REQUIREMENTS)[number], string>> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

const TASK_OPTIONS = TASK_TYPES.map((value) => ({
  value,
  label: taskLabel(value),
}));
const QUALITY_OPTIONS = QUALITY_REQUIREMENTS.map((value) => ({
  value,
  label: QUALITY_LABELS[value],
}));
const PROVIDER_OPTIONS = modelProviders.map((value) => ({
  value,
  label: value,
}));

type Props = {
  line: WorkloadDraftLine;
  index: number;
  errors: LineFieldErrors;
  /** Draft field names AI intake estimated and the person has not edited. */
  inferred: ReadonlySet<string>;
  onChange: (changes: Partial<WorkloadDraftLine>) => void;
  onRemove: () => void;
};

export function WorkloadLineFieldset({
  line,
  index,
  errors,
  inferred,
  onChange,
  onRemove,
}: Props) {
  const id = (field: string) => fieldDomId(line.id, field);
  const providerModels = modelsForProvider(line.currentProvider);

  return (
    <fieldset className="space-y-5 rounded-lg border border-border p-4 sm:p-5">
      <legend className="px-2 text-sm font-semibold text-foreground">
        Workload {index + 1}
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={id("name")}
          label="Workload name"
          error={errors.name}
          inferred={inferred.has("name")}
        >
          {(control) => (
            <input
              {...control}
              className={controlClassName}
              maxLength={80}
              autoComplete="off"
              value={line.name}
              onChange={(event) => onChange({ name: event.target.value })}
            />
          )}
        </Field>

        <SelectField
          id={id("currentProvider")}
          inferred={inferred.has("currentModelId")}
          label="Provider"
          value={line.currentProvider}
          options={PROVIDER_OPTIONS}
          placeholder="Choose a provider"
          disabled={PROVIDER_OPTIONS.length === 0}
          onChange={(currentProvider) =>
            onChange({ currentProvider, currentModelId: "" })
          }
        />

        <SelectField
          id={id("currentModelId")}
          inferred={inferred.has("currentModelId")}
          label="Current model"
          hint="Only models with source-verified prices are listed."
          error={errors.currentModelId}
          value={line.currentModelId}
          options={providerModels.map((model) => ({
            value: model.id,
            label: model.displayName,
          }))}
          placeholder="Choose a model"
          disabled={line.currentProvider === ""}
          onChange={(currentModelId) => onChange({ currentModelId })}
        />

        <SelectField
          id={id("taskType")}
          inferred={inferred.has("taskType")}
          label="Task type"
          value={line.taskType}
          options={TASK_OPTIONS}
          onChange={(value) => {
            const parsed = TaskTypeSchema.safeParse(value);
            if (parsed.success) onChange({ taskType: parsed.data });
          }}
        />

        <SelectField
          id={id("qualityRequirement")}
          inferred={inferred.has("qualityRequirement")}
          label="Quality requirement"
          hint="Model changes and routing respect this requirement."
          value={line.qualityRequirement}
          options={QUALITY_OPTIONS}
          onChange={(value) => {
            const parsed = QualityRequirementSchema.safeParse(value);
            if (parsed.success) onChange({ qualityRequirement: parsed.data });
          }}
        />

        <NumberField
          id={id("requestsPerMonth")}
          inferred={inferred.has("requestsPerMonth")}
          label="Requests per month"
          error={errors.requestsPerMonth}
          value={line.requestsPerMonth}
          min={1}
          max={MAX_REQUESTS_PER_MONTH}
          blankWhenZero
          onChange={(requestsPerMonth) => onChange({ requestsPerMonth })}
        />

        <NumberField
          id={id("avgInputTokens")}
          inferred={inferred.has("avgInputTokens")}
          label="Average input tokens"
          error={errors.avgInputTokens}
          value={line.avgInputTokens}
          min={1}
          max={MAX_INPUT_TOKENS}
          blankWhenZero
          onChange={(avgInputTokens) =>
            onChange(inputTokensChange(line, avgInputTokens))
          }
        />

        <NumberField
          id={id("avgOutputTokens")}
          inferred={inferred.has("avgOutputTokens")}
          label="Average output tokens"
          error={errors.avgOutputTokens}
          value={line.avgOutputTokens}
          min={0}
          max={MAX_OUTPUT_TOKENS}
          blankWhenZero
          onChange={(avgOutputTokens) => onChange({ avgOutputTokens })}
        />

        <NumberField
          id={id("sharedPrefixTokens")}
          inferred={inferred.has("sharedPrefixTokens")}
          label="Shared prompt prefix tokens"
          hint="System prompt or shared context. Use 0 if none."
          error={errors.sharedPrefixTokens}
          value={line.sharedPrefixTokens}
          min={0}
          max={line.avgInputTokens || MAX_INPUT_TOKENS}
          onChange={(sharedPrefixTokens) => onChange({ sharedPrefixTokens })}
        />

        <NumberField
          id={id("deferrable24hShare")}
          inferred={inferred.has("deferrable24hShare")}
          label="Requests that can wait 24 hours (%)"
          hint="Enter 0 to 100. Use 0 for real-time traffic."
          error={errors.deferrable24hShare}
          value={Math.round(line.deferrable24hShare * 100)}
          min={0}
          max={100}
          onChange={(percent) =>
            onChange({ deferrable24hShare: Math.min(percent, 100) / 100 })
          }
        />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onRemove}
        aria-label={`Remove workload ${index + 1}`}
      >
        Remove workload
      </Button>
    </fieldset>
  );
}
