import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createReadTool } from "@earendil-works/pi-coding-agent";
import { afterAll, beforeAll, expect, it } from "vitest";
import { fileLine, unquoted } from "./quote.js";

let tree = "";
beforeAll(async () => { tree = await mkdtemp(join(tmpdir(), "file-line-")); });
afterAll(() => rm(tree, { recursive: true, force: true }));

it.each([
  ["a space", "Q3 plan.txt"],
  ["Chinese", "成本，核算　终版.txt"],
  ["a quotation mark", "the \"odd\" one.txt"],
  ["a <", "a<b.txt"],
])("a file whose name holds %s is opened by pi's read at what stands between the line's quotes, and read back by the page", async (_what, name) => {
  await writeFile(join(tree, name), "held");
  const line = fileLine(name);
  const said = line.slice(line.indexOf("\"") + 1, line.lastIndexOf("\""));
  // cx's files lie under `/tenant`; here they lie in `tree`.
  expect(said).toBe(`/tenant/${name}`);
  const { content } = await createReadTool(tree).execute("one", { path: said.replace("/tenant", tree) });
  expect(content).toMatchObject([{ type: "text", text: expect.stringContaining("held") }]);
  expect(unquoted(`Read this.\n\n${line}`)).toEqual({ quotes: [], files: [name], text: "Read this." });
});
