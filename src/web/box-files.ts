import { fileRow } from "./file-card.js";
import { FileUploads, type FileCard, type FileUploadsPorts } from "./file-uploads.js";
import type { StringKey } from "./strings.js";

/** The files of one box of a card as its page draws them: the row whole, the names they took, and whether each is there. */
export type BoxFilesDrawn = { readonly html: string; readonly names: readonly string[]; readonly ready: boolean };
/** What a page's box asks about its files: how they stand, files chosen, dropped or pasted, and one's × or Try again. */
export type BoxFilesAsk = { readonly op: "read" } | { readonly op: "add" | "paste"; readonly files: readonly File[] } | { readonly op: "remove" | "retry"; readonly id: string };

/**
 * The files in the boxes pages ask for, a page having no way to the seller's computer: kept by the card each box answers and the box's
 * name on it, so a page drawn again finds them, and each goes up the moment it is added as one in the chat's box does. A card's message
 * takes the files of all its boxes.
 */
export class BoxFiles {
  readonly #boxes = new Map<string, { readonly uploads: FileUploads; readonly told: Map<object, (drawn: BoxFilesDrawn) => boolean>; taken: readonly string[] }>();
  constructor(readonly ports: Omit<FileUploadsPorts, "changed"> & { readonly say: (key: StringKey, values?: Readonly<Record<string, string | number>>) => string; readonly pasted: (file: File) => string }) {}

  #key(tab: string, card: string, box: string): string { return JSON.stringify([tab, card, box]); }
  #of(tab: string, card: string) {
    const of = JSON.stringify([tab, card]).slice(0, -1);
    return [...this.#boxes].flatMap(([key, one]) => (key.startsWith(`${of},`) ? [one] : []));
  }

  /** `viewer` is the page that asks: each that shows the box hears its changes through `told`, until that answers that the page is gone. */
  ask(tab: string, card: string, box: string, asked: BoxFilesAsk, viewer: object, told: (drawn: BoxFilesDrawn) => boolean): BoxFilesDrawn {
    const key = this.#key(tab, card, box);
    let one = this.#boxes.get(key);
    if (one === undefined) {
      const made = { uploads: new FileUploads({ ...this.ports, changed: () => { const drawn = this.#drawn(made.uploads.cards, made.uploads); for (const [who, say] of made.told) if (!say(drawn)) made.told.delete(who); } }), told: new Map<object, (drawn: BoxFilesDrawn) => boolean>(), taken: [] as readonly string[] };
      this.#boxes.set(key, one = made);
    }
    one.told.set(viewer, told);
    if (asked.op === "add") one.uploads.add(asked.files);
    else if (asked.op === "paste") one.uploads.add(asked.files, this.ports.pasted);
    else if (asked.op === "remove") one.uploads.remove(asked.id);
    else if (asked.op === "retry") one.uploads.retry(asked.id);
    return this.#drawn(one.uploads.cards, one.uploads);
  }

  #drawn(cards: readonly FileCard[], { names, ready }: FileUploads): BoxFilesDrawn { return { html: fileRow(cards, this.ports.say), names, ready }; }

  has(tab: string, card: string): boolean { return this.#of(tab, card).some((one) => one.uploads.cards.length > 0); }
  /** Whether every file of the card's boxes is there; with none, they are. */
  ready(tab: string, card: string): boolean { return this.#of(tab, card).every((one) => one.uploads.ready); }
  /** The names of the card's files, for its message, which takes them: they leave their boxes. */
  take(tab: string, card: string): readonly string[] {
    return [...new Set(this.#of(tab, card).flatMap((one) => { one.taken = one.uploads.names; one.uploads.clear(); return one.taken; }))];
  }
  /** The card's message was taken back: each box has the files it gave again. */
  back(tab: string, card: string): void { for (const one of this.#of(tab, card)) { one.uploads.returned(one.taken); one.taken = []; } }
}
