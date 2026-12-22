"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_INTAKE_CHARS, type IntakeSuccessResponse } from "@/lib/schemas/intake";
import { controlClassName } from "@/components/workload/form-field";
import { useIntakeRequest } from "./use-intake-request";

type Props = {
  /** Called with the model's reading of the description, for the person to review. */
  onResult: (result: IntakeSuccessResponse) => void;
  disabled?: boolean;
};

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

/**
 * Optional plain-English entry. It only fills the form: nothing is priced
 * until the person has reviewed the values and pressed Calculate.
 */
export function IntakePanel({ onResult, disabled = false }: Props) {
  const [text, setText] = useState("");
  const { status, error, submit } = useIntakeRequest();
  const isLoading = status === "loading";
  // Once the server says intake is off, stop offering it for this visit.
  const isOff = error?.code === "disabled";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length === 0 || isLoading) return;
    const result = await submit(trimmed);
    if (result) {
      onResult(result);
      setText("");
    }
  }

  return (
    <section
      aria-labelledby="intake-title"
      className="mb-8 space-y-3 rounded-lg border border-border bg-secondary/50 p-4 sm:p-5"
    >
      <div className="space-y-1">
        <h3 id="intake-title" className="text-base font-semibold text-foreground">
          Describe it in your own words
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          Optional. We read your description and fill in the form below for you to
          check. Prefer to type the numbers yourself? Skip this and use the form.
        </p>
      </div>

      {isOff ? (
        <p role="alert" className="text-sm font-medium text-foreground">
          {error?.message}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <label htmlFor="intake-text" className="sr-only">
            Describe your LLM workload
          </label>
          <textarea
            id="intake-text"
            className={`${controlClassName} h-28 py-2 leading-6`}
            maxLength={MAX_INTAKE_CHARS}
            value={text}
            placeholder={EXAMPLE}
            disabled={disabled || isLoading}
            aria-describedby="intake-help"
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="intake-help" className="text-xs text-muted-foreground">
              Mention the model, volumes and what the work is. {text.length} /{" "}
              {MAX_INTAKE_CHARS} characters.
            </p>
            <Button
              type="submit"
              variant="secondary"
              disabled={disabled || isLoading || text.trim().length === 0}
            >
              {isLoading ? "Reading your description…" : "Fill the form from this"}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error.message}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
