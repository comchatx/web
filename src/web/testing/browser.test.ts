import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { browser } from "./browser.js";
import { eventually } from "../../shared/eventually.js";

const scratch = mkdtempSync(join(tmpdir(), "cmx-browser-test-"));
afterEach(() => { vi.unstubAllEnvs(); });
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };

describe("the browser the layout rigs drive", () => {
  it("fails a command Chrome never answers, naming it, and ends the browser that never came up", async () => {
    // A stand-in for Chrome that opens its pipe, says where it runs and answers nothing, as a browser that has stopped answering.
    const pidFile = join(scratch, "pid");
    const silent = join(scratch, "silent-chrome.mjs");
    writeFileSync(silent, `#!/usr/bin/env node\nimport { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(pidFile)}, String(process.pid));\nsetInterval(() => undefined, 1000);\n`);
    chmodSync(silent, 0o755);
    vi.stubEnv("CHROME_PATH", silent);
    await expect(browser({ answerMs: 3_000 })).rejects.toThrow("Target.getTargets: no answer from Chrome in 3 s");
    const pid = Number(readFileSync(pidFile, "utf8"));
    await eventually(() => { expect(alive(pid)).toBe(false); });
  });
});
