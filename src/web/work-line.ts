/**
 * The line one stretch of cx's work folds into. It counts what the steps' own records say and invents nothing: the kinds and
 * their order are Claude's, and so are the words. Pure: no DOM, no clock.
 */
import { STRINGS, type Language, type StringKey } from "./strings.js";

/** What a step counts as: a command, a file read, a file saved (made or changed: a write's record does not say which), or any other tool; and whether it ran at all. */
export type Step = { readonly kind: "run" | "read" | "save" | "use"; readonly state: "pending" | "success" | "error" | "stopped"; readonly ran: boolean; readonly file?: string };

/**
 * Whether the line counts the step as done. One that failed is among those tried, and said beside them, but a file is saved only where its
 * write succeeded. One the person stopped had begun, if it ran, as a command does; a file it had not finished with is neither read nor saved.
 */
const counts = ({ kind, state, ran }: Step): boolean => state === "success" || (ran && (state === "error" ? kind !== "save" : state === "stopped" && (kind === "run" || kind === "use")));

/** The line's words, one string a kind; `thought`, whether cx's thinking is in the stretch. Nothing is said to be done that is not, so a stop alone has no words of its own. */
export function sum(steps: readonly Step[], thought: boolean, language: Language): readonly string[] {
  const say = (key: StringKey, n: number): string => STRINGS[key][language].replace("{n}", String(n));
  const en = language === "en";
  const parts = (["run", "read", "save", "use"] as const).flatMap((kind) => {
    const all = steps.filter((step) => step.kind === kind), done = all.filter(counts), bad = all.filter((step) => step.state === "error").length;
    // A file read or saved twice is one file; a command or a tool counts each time.
    const n = kind === "run" || kind === "use" ? done.length : new Set(done.map((step) => step.file ?? step)).size;
    const failed = bad === 0 ? undefined : say("work.failed", bad);
    if (n === 0) return failed ?? [];
    const words = say(n === 1 ? `work.${kind}One` : `work.${kind}`, n);
    return failed === undefined ? words : en ? `${words} (${failed})` : `${words}（${failed}）`;
  });
  if (parts.length === 0) return [thought ? STRINGS["work.thought"][language] : steps.some((step) => step.state === "pending") ? STRINGS["line.sent"][language] : ""];
  return parts.map((words, at) => (at > 0 && en ? words[0]!.toLowerCase() + words.slice(1) : words) + (at === parts.length - 1 ? "" : en ? ", " : "，"));
}
