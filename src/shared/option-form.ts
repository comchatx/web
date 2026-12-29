/**
 * The option card's form: one asking of one or several questions, each with options, that a package puts in front of the seller without
 * holding cx. It rides pi's `input` dialog, as the JSON of its placeholder, and comes back as that dialog's one value; the page draws it as
 * the option card for any package that sends it. `OPTION_FORM` is the mark that tells it from any other input. A package that answers the
 * seller's answers to cx writes them as a custom message whose `details` are an `OptionRecord`, and the page draws that as the card left.
 */
export const OPTION_FORM = "comchatx.options/1";
/**
 * The confirm card's form: one thing proposed for a yes or a no, which cx does not wait on either. It rides the same `input`, under the
 * same `ask` and the same rules; only the card drawn differs. 是 or 否 comes back as `{ form, confirmed }`, and a package's record of it
 * is a `ConfirmRecord`.
 */
export const CONFIRM_FORM = "comchatx.confirm/1";
/**
 * The plugin card's form: one to three npm package names a package puts in front of the seller as the Plugins page's own cards, each with
 * its +, under the same `ask` and the same rules; cx does not wait on it. It carries the names alone: what each is, the page reads as its
 * Discover does. The first + pressed comes back as `{ form, added }`, the plugin's name, and a card none of whose names the page can draw
 * as `{ form, added: null }`; × declines it. A package's record of it is a `PluginsRecord`, whose `added` is null where the card was put
 * away or none could be shown.
 */
export const PLUGINS_FORM = "comchatx.plugins/1";

/**
 * The card of the board an asking stands on, by its path in the tenant tree (`/tenant/board/<person>/<tab>/<file>.md`), where a package put
 * it on one: with a card the board can draw, the chat shows that card's row alone. The answer goes to the same input from either place.
 * A record that names it again leaves the row in the chat too.
 */
export type OnCard = { readonly card?: string };
export type OptionChoice = { readonly name: string; readonly line?: string };
export type OptionQuestion = {
  readonly words: string;
  readonly options: readonly OptionChoice[];
  /** Several answers: a box before each option. Without it one answer, a ring before each. */
  readonly several?: true;
  /** No last row for the seller's own words. Without it every question ends in one, as signed. */
  readonly own?: false;
};
export type OptionForm = OnCard & {
  readonly form: typeof OPTION_FORM;
  /** The package's name for this asking: the same when it asks it again in another start of the computer. */
  readonly ask: string;
  readonly questions: readonly OptionQuestion[];
};
export type ConfirmForm = OnCard & {
  readonly form: typeof CONFIRM_FORM;
  readonly ask: string;
  /** What is proposed, as the band at the card's head says it. */
  readonly title: string;
  /** What will happen, under the band; absent, the card has the band and its two buttons alone. */
  readonly message?: string;
};
export type PluginsForm = OnCard & {
  readonly form: typeof PLUGINS_FORM;
  readonly ask: string;
  /** npm names, one to three, in the order the package gave them. */
  readonly packages: readonly string[];
};
/** Any form a package asks without holding cx: the one marker every rule keys on. */
export type AskForm = OptionForm | ConfirmForm | PluginsForm;
/** A question's answer: the options chosen, by name, in the card's order, and the seller's own words; null for one passed with Skip. */
export type OptionAnswer = { readonly chosen: readonly string[]; readonly own?: string } | null;
/** What 提交 sends as the input's value: an answer a question, in order. A card with nothing answered is declined instead. */
export type OptionAnswers = { readonly form: typeof OPTION_FORM; readonly answers: readonly OptionAnswer[] };
/** The conversation's record of an answered asking, as a package writes it into the custom message's `details`. */
export type OptionRecord = OnCard & { readonly form: typeof OPTION_FORM; readonly ask: string; readonly questions: readonly { readonly words: string }[]; readonly answers: readonly OptionAnswer[] };
/** The conversation's record of a proposal answered, as a package writes it. */
export type ConfirmRecord = OnCard & { readonly form: typeof CONFIRM_FORM; readonly ask: string; readonly title: string; readonly confirmed: boolean };
/** The conversation's record of a plugin card answered, as a package writes it: the input's title, the plugin pressed, or null where none was: `shown` is false where none of the plugins could be drawn, and absent where the seller put the card away. */
export type PluginsRecord = OnCard & { readonly form: typeof PLUGINS_FORM; readonly ask: string; readonly title: string; readonly packages: readonly string[]; readonly added: string | null; readonly shown?: false };
export type AskRecord = OptionRecord | ConfirmRecord | PluginsRecord;

const record = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const parsed = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value) as unknown; } catch { return undefined; }
};

const onCard = (value: Readonly<Record<string, unknown>>): OnCard => (text(value["card"]) ? { card: value["card"] } : {});

function choice(value: unknown): OptionChoice | undefined {
  if (!record(value) || !text(value["name"])) return undefined;
  return text(value["line"]) ? { name: value["name"], line: value["line"] } : { name: value["name"] };
}

function question(value: unknown): OptionQuestion | undefined {
  if (!record(value) || !text(value["words"]) || !Array.isArray(value["options"])) return undefined;
  const options = value["options"].map(choice);
  if (options.length === 0 || options.some((one) => one === undefined)) return undefined;
  return { words: value["words"], options: options as OptionChoice[], ...(value["several"] === true ? { several: true } : {}), ...(value["own"] === false ? { own: false } : {}) };
}

/** An npm package's name as npm's own rule shapes it: lower case, an optional scope, at most 214 characters. */
const npmName = (value: unknown): value is string => typeof value === "string" && value.length <= 214 && /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/.test(value);
/** One to three npm names, no two alike; anything else is none. */
export const readPackages = (value: unknown): readonly string[] | undefined =>
  Array.isArray(value) && value.length >= 1 && value.length <= 3 && value.every(npmName) && new Set(value).size === value.length ? value as string[] : undefined;

/**
 * The notice's form: a package's word to the seller in both languages, as the JSON of `{ form, en, zh }` in a notice's message, since
 * the page alone knows the seller's language. `en` is its words where `zh` is missing or the page speaks English.
 */
export const NOTICE_FORM = "comchatx.notice/1";

/** A notice's message in the page's language: one that does not read whole as the notice's form is drawn as written. */
export function noticeWords(message: string, language: "zh" | "en"): string {
  const form = parsed(message);
  if (!record(form) || form["form"] !== NOTICE_FORM || !text(form["en"])) return message;
  return language === "zh" && text(form["zh"]) ? form["zh"] : form["en"];
}

/** An input's placeholder read as any form: one that does not read whole, or carries another mark, is no form, and the input is drawn as it is. */
export function readOptionForm(value: unknown): AskForm | undefined {
  const form = parsed(value);
  if (record(form) && form["form"] === CONFIRM_FORM && text(form["ask"]) && text(form["title"])) {
    return { form: CONFIRM_FORM, ask: form["ask"], title: form["title"], ...(text(form["message"]) ? { message: form["message"] } : {}), ...onCard(form) };
  }
  if (record(form) && form["form"] === PLUGINS_FORM && text(form["ask"])) {
    const packages = readPackages(form["packages"]);
    return packages === undefined ? undefined : { form: PLUGINS_FORM, ask: form["ask"], packages, ...onCard(form) };
  }
  if (!record(form) || form["form"] !== OPTION_FORM || !text(form["ask"]) || !Array.isArray(form["questions"])) return undefined;
  const questions = form["questions"].map(question);
  if (questions.length === 0 || questions.some((one) => one === undefined)) return undefined;
  return { form: OPTION_FORM, ask: form["ask"], questions: questions as OptionQuestion[], ...onCard(form) };
}

function answer(value: unknown): OptionAnswer | undefined {
  if (value === null) return null;
  if (!record(value) || !Array.isArray(value["chosen"]) || !value["chosen"].every((one) => typeof one === "string")) return undefined;
  return typeof value["own"] === "string" ? { chosen: value["chosen"] as string[], own: value["own"] } : { chosen: value["chosen"] as string[] };
}

/** A custom message's details read as the record of an answered asking, of any form; anything else is not one. */
export function readOptionRecord(value: unknown): AskRecord | undefined {
  if (record(value) && value["form"] === PLUGINS_FORM && text(value["ask"]) && typeof value["title"] === "string") {
    const packages = readPackages(value["packages"]);
    const added = value["added"];
    if (packages === undefined || !(added === null || (typeof added === "string" && packages.includes(added)))) return undefined;
    return { form: PLUGINS_FORM, ask: value["ask"], title: value["title"], packages, added, ...(added === null && value["shown"] === false ? { shown: false } : {}), ...onCard(value) };
  }
  if (record(value) && value["form"] === CONFIRM_FORM && text(value["ask"]) && typeof value["title"] === "string" && typeof value["confirmed"] === "boolean") {
    return { form: CONFIRM_FORM, ask: value["ask"], title: value["title"], confirmed: value["confirmed"], ...onCard(value) };
  }
  if (!record(value) || value["form"] !== OPTION_FORM || !text(value["ask"]) || !Array.isArray(value["questions"]) || !Array.isArray(value["answers"])) return undefined;
  const questions = value["questions"].map((one) => (record(one) && typeof one["words"] === "string" ? { words: one["words"] } : undefined));
  const answers = value["answers"].map(answer);
  if (questions.some((one) => one === undefined) || answers.some((one) => one === undefined) || answers.length !== questions.length) return undefined;
  return { form: OPTION_FORM, ask: value["ask"], questions: questions as { words: string }[], answers: answers as OptionAnswer[], ...onCard(value) };
}

/** The input's value 提交 sends. */
export const answersValue = (answers: readonly OptionAnswer[]): string => JSON.stringify({ form: OPTION_FORM, answers } satisfies OptionAnswers);

/** The value 提交 sent read back: what the card left shows before the package's record of it arrives. */
export function readAnswersValue(value: string): readonly OptionAnswer[] | undefined {
  const read = parsed(value);
  if (!record(read) || read["form"] !== OPTION_FORM || !Array.isArray(read["answers"])) return undefined;
  const answers = read["answers"].map(answer);
  return answers.some((one) => one === undefined) ? undefined : answers as OptionAnswer[];
}

/** The input's value 是 or 否 sends. */
export const confirmedValue = (confirmed: boolean): string => JSON.stringify({ form: CONFIRM_FORM, confirmed });

/** The value 是 or 否 sent read back. */
export function readConfirmedValue(value: string): boolean | undefined {
  const read = parsed(value);
  return record(read) && read["form"] === CONFIRM_FORM && typeof read["confirmed"] === "boolean" ? read["confirmed"] : undefined;
}

/** The input's value the first + sends: the plugin pressed, by its npm name; null where none of the card's names could be drawn. */
export const addedValue = (added: string | null): string => JSON.stringify({ form: PLUGINS_FORM, added });

/** The value + sent read back: the plugin's name, null for none shown, or undefined for a value that is not this form's. */
export function readAddedValue(value: string): string | null | undefined {
  const read = parsed(value);
  if (!record(read) || read["form"] !== PLUGINS_FORM) return undefined;
  return read["added"] === null ? null : npmName(read["added"]) ? read["added"] : undefined;
}
