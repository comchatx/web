/**
 * A quote the person put in a message: pi's id for the quoted entry, its place in the life as `<epoch>:<seq>`, and the words they saw —
 * a message of theirs whole, or what they selected in an answer.
 */
export type Quote = { readonly entry: string; readonly at: string; readonly words: string; readonly from?: QuoteFrom };

/**
 * Where on the board a quote's words were, for one quoted there: its tab, the card's file on that tab or the tree's file a tab shows, and
 * the source its card draws — 「收件箱 · {title}」, a board's name, a file's name. A quote from the board has no entry and no place.
 */
export type QuoteFrom = { readonly board: string; readonly card?: string; readonly file?: string; readonly label: string };

/**
 * The source line a quote from a board draws, one rule wherever it was quoted: words with a title, of a card or handed by a page, the
 * board's name and the title; a whole card, or words with none, the board's name. A file's is its own name, apart.
 */
export const boardSource = (name: string, part: { readonly card?: string; readonly title?: string; readonly whole?: boolean }): string =>
  part.whole !== true && part.title !== undefined && part.title !== "" ? `${name} · ${part.title}` : name;

/**
 * A quote waiting in the message box: whose words it holds, which marks the quoted entry as read, and when they were said, which a card
 * shows; the marker carries neither. Both are the quoted entry's, and unknown for a quote that came back in a message while the entry
 * cannot be read.
 */
export type Held = Quote & { readonly who: "you" | "cx" | undefined; readonly time: number | undefined };

const MARKER = /<quote\b([^>]*)>([\s\S]*?)<\/quote>\s*/g;
const attribute = (attributes: string, name: string): string => unescaped(new RegExp(`\\b${name}="([^"]*)"`).exec(attributes)?.[1] ?? "");
/** A board's or a file's name may hold any character, so a source's values are written as an attribute's are. */
const escaped = (value: string): string => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unescaped = (value: string): string => value.replace(/&(quot|lt|gt|amp);/g, (_, name: string) => ({ quot: "\"", lt: "<", gt: ">", amp: "&" })[name]!);

/** Quoted words never end a marker early: a literal closing tag in them is written with a space, which closes nothing. */
const closed = (words: string): string => words.replace(/<\/quote>/gi, "</ quote>");
const named = (value: string): string => value.replace(/[">\s]/g, "");

/** The zone the page shows times in, the browser's own: a quote's card is drawn on it, so cx is told it too. */
export const pageZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The marker a quote is sent as, before the person's own words, with the zone its card's time was shown in. */
export const marker = (quote: Quote, zone: string = pageZone()): string => {
  const from = quote.from;
  if (from !== undefined) {
    const more = [["card", from.card], ["file", from.file]].flatMap(([name, value]) => (value === undefined ? [] : [` ${name}="${escaped(value)}"`])).join("");
    return `<quote board="${escaped(from.board)}"${more} from="${escaped(from.label)}">${closed(quote.words)}</quote>`;
  }
  return `<quote entry="${named(quote.entry)}" at="${named(quote.at)}"${zone === "" ? "" : ` zone="${named(zone)}"`}>${closed(quote.words)}</quote>`;
};

/** Where the box writes a file the seller adds: the top of their files. No name holds a slash, so what follows is the name whole. */
const AT = "/tenant/";
/**
 * One line naming a file by its full path, as pi names one given with `@`: cx opens it, and searches for none. Nothing in it is escaped;
 * the line's end closes it.
 * A computer still on pi 1.9.1 drops a leading `@` from it and turns a full-width space (U+3000) into a plain one, so a name with either
 * needs a later image: there `@book.csv` can read `book.csv` instead when both are there.
 */
export const fileLine = (name: string): string => `<file name="${AT}${name}"/>`;
/** The line, with its path or the bare name it held before, and the `@name` or `@"name"` of messages sent before it. No name holds a slash, and a quote's closing tag does. */
const FILE_LINE = /^(?:<file name="(.+)"\/>|@(?:"(.+)"|([^\s/]+)))$/su;

/**
 * A message as it is sent: one marker per quote, with the zone its card's time was shown in, then the person's words, then a line for
 * each file it names. A command named at the words' start goes before the markers, followed by a space, where pi reads a command.
 */
export function sentWith(quotes: readonly Quote[], words: string, files: readonly string[] = [], zone?: string): string {
  const command = quotes.length === 0 ? undefined : /^\/\S+(?=\s|$)/.exec(words)?.[0];
  const rest = command === undefined ? words : words.slice(command.length).trim();
  const body = [...quotes.map((quote) => marker(quote, zone ?? pageZone())), ...(rest === "" ? [] : [rest]), ...(files.length === 0 ? [] : [files.map(fileLine).join("\n")])].join("\n\n");
  return command === undefined ? body : `${command} ${body}`;
}

/**
 * A message as it is read back: the quotes its markers carry, in their order; the files it names, read from its last lines, after a
 * blank line, each a file line (`fileLine`), as it is written now or was before; and the person's own words with every marker and those lines taken out. A seller's own
 * last line of that shape is read as a file.
 */
export function unquoted(message: string): { readonly quotes: readonly Quote[]; readonly files: readonly string[]; readonly text: string } {
  // The files' lines go first: a quote's marker takes the blank line after it, and with it what holds them apart from a command.
  const whole = message.trimEnd(), last = whole.split(/\n\s*\n/).at(-1)!, lines = last.trim().split("\n");
  const files = lines.every((line) => FILE_LINE.test(line)) ? lines.map((line) => { const [, tagged, quoted, bare] = FILE_LINE.exec(line)!; return tagged?.replace(/^\/tenant\//, "") ?? quoted ?? bare!; }) : [];
  const quotes: Quote[] = [];
  const rest = (files.length === 0 ? message : whole.slice(0, -last.length)).replace(MARKER, (_, attributes: string, words: string) => {
    const board = attribute(attributes, "board");
    const card = attribute(attributes, "card"), file = attribute(attributes, "file");
    const from: QuoteFrom | undefined = board === "" && file === "" ? undefined : { board, ...(card === "" ? {} : { card }), ...(file === "" ? {} : { file }), label: attribute(attributes, "from") || board || file };
    quotes.push({ entry: attribute(attributes, "entry"), at: attribute(attributes, "at"), words, ...(from === undefined ? {} : { from }) });
    return "";
  });
  if (quotes.length === 0 && files.length === 0) return { quotes, files, text: message };
  return { quotes, files, text: rest.trim() };
}

export const sameQuote = (a: Quote, b: Quote): boolean =>
  a.entry === b.entry && a.words === b.words && a.from?.board === b.from?.board && a.from?.card === b.from?.card && a.from?.file === b.from?.file;

/** The first words of a quote, as a name says which one: six words, or fourteen characters where the words are not spaced. */
export function opening(words: string): string {
  const flat = words.replace(/\s+/g, " ").trim();
  const spaced = flat.split(" ");
  const cut = spaced.length > 1 ? spaced.slice(0, 6).join(" ") : flat.slice(0, 14);
  const short = cut.length > 40 ? cut.slice(0, 40) : cut;
  return short.length < flat.length ? `${short}…` : short;
}
