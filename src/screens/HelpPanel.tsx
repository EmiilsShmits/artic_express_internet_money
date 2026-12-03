"use client";
/**
 * HELP PANEL: the "get help" button on one finding, and everything that follows it. Owner: UX.
 * Sits inside a fix on the plan screen (src/components/results/FixRow.tsx). Styled to DESIGN.md; the props and logic are unchanged.
 *
 * Props:
 *   agent     the agent that offers the help: button text (label), description, the service
 *             provider it works with (if any) and the questions it asks before it starts.
 *   run       the help request on this finding so far. Missing until the owner has asked once.
 *             status "running": show run.progress.  "done": show run.result.  "failed": show run.error.
 *             It updates by itself every 1.5 seconds while the agent works.
 *   onSubmit  call with the owner's answers (by question id, empty ones left out) to start the agent.
 *             The promise resolves when the agent has started and rejects with a message to show.
 *
 * Like every screen file: no fetch, no polling, no router. Only props and the callback.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { AgentInfo, HelpRun, Question } from "@/lib/contract";

export type HelpPanelProps = {
  agent: AgentInfo;
  run?: HelpRun;
  onSubmit: (answers: Record<string, string>) => Promise<void>;
};

/** A choice question with more options than this becomes a dropdown instead of radio buttons. */
const MAX_RADIO_OPTIONS = 5;
/** How long to show "Working…" after a request was accepted while the first update has not arrived. */
const START_WAIT_MS = 15_000;

const primaryButton =
  "inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-white shadow-card transition-colors hover:bg-ink/85 disabled:opacity-50";
const quietButton =
  "text-[15px] font-semibold text-ink-soft underline decoration-line underline-offset-4 hover:text-ink disabled:opacity-50";
const inputBox =
  "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[16px] outline-none transition-shadow focus:border-accent focus:shadow-[0_0_0_4px_var(--color-accent-soft)]";

const choicesOf = (question: Question): string[] =>
  question.type === "choice" ? (question.options ?? []) : [];

const usesRadios = (question: Question): boolean => {
  const count = choicesOf(question).length;
  return count > 0 && count <= MAX_RADIO_OPTIONS;
};

export default function HelpPanel({ agent, run, onSubmit }: HelpPanelProps) {
  const baseId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  // Set when a request was accepted. Remembers the run on screen then, so it is not taken for the new one.
  const [sent, setSent] = useState<{ after: string | null } | null>(null);

  const shownRun = run?.startedAt ?? null;
  const starting = sent !== null && sent.after === shownRun;
  const working = starting || run?.status === "running";

  const fieldId = (question: Question) => `${baseId}-${question.id}`;
  /** The element to put the cursor in for a question (the first radio button for radio groups). */
  const focusId = (question: Question) =>
    usesRadios(question) ? `${fieldId(question)}-0` : fieldId(question);

  // Put the cursor in the first question when the form opens.
  useEffect(() => {
    if (formOpen) form.current?.querySelector<HTMLElement>("input, textarea, select")?.focus();
  }, [formOpen]);

  // If no update arrives after a request was accepted, stop waiting and show the controls again.
  useEffect(() => {
    if (!starting) return;
    const timer = setTimeout(() => setSent(null), START_WAIT_MS);
    return () => clearTimeout(timer);
  }, [starting]);

  async function send(values: Record<string, string>) {
    if (sending) return;
    setSending(true);
    setSendError(undefined);
    try {
      await onSubmit(values);
      setSent({ after: shownRun });
      setFormOpen(false);
      panel.current?.focus();
    } catch (problem) {
      setSendError(
        problem instanceof Error && problem.message
          ? problem.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  /** The help button, "Ask again" and "Try again" all come here. */
  function begin() {
    setSendError(undefined);
    if (agent.questions.length === 0) {
      void send({});
      return;
    }
    if (run) setAnswers(run.answers);
    setMissing({});
    setFormOpen(true);
  }

  function cancel() {
    setFormOpen(false);
    setSendError(undefined);
    panel.current?.focus();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values: Record<string, string> = {};
    const problems: Record<string, string> = {};
    for (const question of agent.questions) {
      let value = (answers[question.id] ?? "").trim();
      const choices = choicesOf(question);
      if (choices.length > 0 && !choices.includes(value)) value = "";
      if (value) values[question.id] = value;
      else if (question.required) problems[question.id] = "Please answer this question.";
    }
    setMissing(problems);
    const firstMissing = agent.questions.find((question) => problems[question.id]);
    if (firstMissing) {
      document.getElementById(focusId(firstMissing))?.focus();
      return;
    }
    void send(values);
  }

  function answer(question: Question, value: string) {
    setAnswers((before) => ({ ...before, [question.id]: value }));
    if (missing[question.id]) setMissing((before) => ({ ...before, [question.id]: "" }));
  }

  const progress = starting ? [] : (run?.progress ?? []);
  const result = run?.status === "done" ? run.result : undefined;

  return (
    <div ref={panel} tabIndex={-1} className="mt-5 rounded-2xl bg-mist p-5 outline-none">
      {working ? (
        <div role="status" aria-live="polite">
          <p className="text-[16px] font-semibold">{agent.label}</p>
          <ul className="mt-1 flex flex-col gap-1 text-[15px]">
            {progress.length === 0 ? <li>Working…</li> : null}
            {progress.map((line, index) => (
              <li key={index}>
                {line.done ? "✓" : "…"} {line.label}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          {run?.status === "done" ? (
            <div>
              <p className="text-[16px] font-semibold">{result?.summary ?? "Done."}</p>
              {result?.blocks.map((block, index) => (
                <div key={index} className="mt-2">
                  {block.title ? <h4 className="text-[16px] font-semibold">{block.title}</h4> : null}
                  <p className="whitespace-pre-wrap text-[15px]">{block.text}</p>
                </div>
              ))}
              {result?.actions.map((action, index) => (
                <div key={index} className="mt-3">
                  <a
                    className={`inline-block ${primaryButton}`}
                    href={action.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {action.label}
                  </a>
                  {action.note ? <p className="mt-1 text-[13px] text-ink-soft">{action.note}</p> : null}
                </div>
              ))}
            </div>
          ) : null}

          {run?.status === "failed" ? (
            <p className="text-[15px] text-rose">{run.error ?? "This did not work. Please try again."}</p>
          ) : null}

          {formOpen ? (
            <form ref={form} onSubmit={submit} noValidate className={run ? "mt-4 border-t border-line pt-4" : undefined}>
              <p className="text-[16px] font-semibold">{agent.label}</p>
              {agent.questions.map((question) => (
                <QuestionField
                  key={question.id}
                  id={fieldId(question)}
                  question={question}
                  value={answers[question.id] ?? ""}
                  error={missing[question.id]}
                  onChange={(value) => answer(question, value)}
                />
              ))}
              {sendError ? (
                <p role="alert" className="mt-3 text-[15px] text-rose">
                  {sendError}
                </p>
              ) : null}
              <div className="mt-3 flex items-center gap-3">
                <button type="submit" className={primaryButton} disabled={sending}>
                  {sending ? "Sending…" : "Start"}
                </button>
                <button type="button" className={quietButton} onClick={cancel} disabled={sending}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className={run ? "mt-3" : undefined}>
              {run ? (
                <button type="button" className={quietButton} onClick={begin} disabled={sending}>
                  {sending ? "Starting…" : run.status === "failed" ? "Try again" : "Ask again"}
                </button>
              ) : (
                <>
                  <button type="button" className={primaryButton} onClick={begin} disabled={sending}>
                    {sending ? "Starting…" : agent.label}
                  </button>
                  {agent.description ? (
                    <p className="mt-1 text-[15px] text-ink-soft">{agent.description}</p>
                  ) : null}
                  {agent.provider ? (
                    <p className="mt-1 text-[13px] text-ink-faint">Works with {agent.provider.name}</p>
                  ) : null}
                </>
              )}
              {sendError ? (
                <p role="alert" className="mt-2 text-[15px] text-rose">
                  {sendError}
                </p>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** One question of the form: a text line, a text box, radio buttons or a dropdown. */
function QuestionField({
  id,
  question,
  value,
  error,
  onChange,
}: {
  id: string;
  question: Question;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;
  const choices = choicesOf(question);
  const labelText = (
    <>
      {question.label}
      {question.required ? <span className="font-normal text-ink-faint"> (required)</span> : null}
    </>
  );
  const errorLine = error ? (
    <p id={errorId} role="alert" className="mt-1 text-[15px] text-rose">
      {error}
    </p>
  ) : null;
  const common = {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
  };

  if (usesRadios(question)) {
    // An optional question gets one more button, so a choice can be taken back.
    const options = question.required ? choices : [...choices, ""];
    return (
      <fieldset className="mt-3" {...common}>
        <legend className="text-[16px] font-semibold">{labelText}</legend>
        {options.map((option, index) => (
          <div key={index} className="mt-1 flex items-center gap-2 text-[15px]">
            <input
              className="size-4 accent-accent"
              type="radio"
              id={`${id}-${index}`}
              name={id}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              required={question.required}
            />
            <label htmlFor={`${id}-${index}`} className={option ? undefined : "text-ink-faint"}>
              {option || "No answer"}
            </label>
          </div>
        ))}
        {errorLine}
      </fieldset>
    );
  }

  return (
    <div className="mt-3">
      <label htmlFor={id} className="block text-[16px] font-semibold">
        {labelText}
      </label>
      {choices.length > 0 ? (
        <select
          id={id}
          className={inputBox}
          value={choices.includes(value) ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          required={question.required}
          {...common}
        >
          <option value="">Choose…</option>
          {choices.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : question.type === "longtext" ? (
        <textarea
          id={id}
          className={inputBox}
          rows={4}
          value={value}
          placeholder={question.placeholder}
          onChange={(event) => onChange(event.target.value)}
          required={question.required}
          {...common}
        />
      ) : (
        <input
          id={id}
          type="text"
          className={inputBox}
          value={value}
          placeholder={question.placeholder}
          onChange={(event) => onChange(event.target.value)}
          required={question.required}
          {...common}
        />
      )}
      {errorLine}
    </div>
  );
}
