import type { ReactNode } from "react";

export type ControlProps = {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
};

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** True when AI intake estimated this value and the person has not edited it. */
  inferred?: boolean;
  children: (control: ControlProps) => ReactNode;
};

export const controlClassName =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Label, hint and error message around one control. The control receives the
 * id and ARIA attributes so the three stay wired together.
 */
export function Field({
  id,
  label,
  hint,
  error,
  inferred = false,
  children,
}: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
        {inferred ? (
          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-950">
            Inferred
          </span>
        ) : null}
      </label>
      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })}
      {hint ? (
        <p id={hintId} className="text-xs leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-medium leading-5 text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type NumberFieldProps = Omit<FieldProps, "children"> & {
  value: number;
  min: number;
  max: number;
  /** Show an empty box instead of 0 until the person types something. */
  blankWhenZero?: boolean;
  onChange: (value: number) => void;
};

export function NumberField({
  value,
  min,
  max,
  blankWhenZero = false,
  onChange,
  ...field
}: NumberFieldProps) {
  return (
    <Field {...field}>
      {(control) => (
        <input
          {...control}
          type="number"
          inputMode="numeric"
          className={controlClassName}
          min={min}
          max={max}
          step={1}
          value={blankWhenZero && value === 0 ? "" : value}
          onChange={(event) => onChange(Number(event.target.value) || 0)}
        />
      )}
    </Field>
  );
}

type SelectOption = { value: string; label: string };

type SelectFieldProps = Omit<FieldProps, "children"> & {
  value: string;
  options: readonly SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

export function SelectField({
  value,
  options,
  placeholder,
  disabled,
  onChange,
  ...field
}: SelectFieldProps) {
  return (
    <Field {...field}>
      {(control) => (
        <select
          {...control}
          className={controlClassName}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {placeholder !== undefined ? (
            <option value="">{placeholder}</option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
