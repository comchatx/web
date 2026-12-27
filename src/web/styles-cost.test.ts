import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const SITE = join(import.meta.dirname, "site");

/**
 * The browser answers a node put in anywhere by every rule whose last part follows a sibling and names nothing (`* + *`): it styles all
 * that stands in the same parent again, in the chat every old message at each piece of an answer. `:not(:first-child)` says the same of
 * the node alone.
 */
it("ends no rule in a sibling of anything that names nothing itself, which would style the whole chat again at each piece", () => {
  const found = readdirSync(SITE).filter((file) => file.endsWith(".css")).flatMap((file) =>
    [...readFileSync(join(SITE, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|[\s>+~(,])\*\s*[+~]\s*(?:\*|:not\()[^,{]*/gm)].map(([rule]) => `${file}: ${rule.trim()}`));
  expect(found).toEqual([]);
});
