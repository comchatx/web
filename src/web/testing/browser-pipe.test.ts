import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { expect, it, vi } from "vitest";

// A Chrome whose pipe is reset as it dies, which Linux says as ECONNRESET on the pipe's read: the stand-in is the process, its pipes plain
// streams the test can break.
const chrome = vi.hoisted(() => ({ made: [] as { readonly to: import("node:stream").PassThrough; readonly from: import("node:stream").PassThrough; readonly killed: () => boolean }[] }));
vi.mock("node:child_process", () => ({
  spawn: () => {
    const process = Object.assign(new EventEmitter(), { exitCode: null as number | null, signalCode: null as string | null, stdio: [null, null, null, new PassThrough(), new PassThrough()] as const });
    let killed = false;
    Object.assign(process, { kill: () => { killed = true; process.signalCode = "SIGTERM"; setImmediate(() => process.emit("exit", null, "SIGTERM")); return true; } });
    chrome.made.push({ to: process.stdio[3], from: process.stdio[4], killed: () => killed });
    return process;
  },
}));
const { browser } = await import("./browser.js");

it.each([["read", "from"], ["write", "to"]] as const)("fails the command waiting when Chrome's pipe resets under a %s, and ends the browser, leaving no error unhandled", async (_how, side) => {
  const opening = browser({ answerMs: 60_000 });
  await vi.waitFor(() => { expect(chrome.made.length).toBeGreaterThan(0); });
  const made = chrome.made.at(-1)!;
  made[side].emit("error", Object.assign(new Error(`${side === "from" ? "read" : "write"} ECONNRESET`), { code: "ECONNRESET" }));
  await expect(opening).rejects.toThrow(`Target.getTargets: Chrome's pipe: ${side === "from" ? "read" : "write"} ECONNRESET`);
  expect(made.killed()).toBe(true);
});
