// App Director for OpenClaw: runs the openclaw program, for setup.mjs and doctor.mjs. framework-owned: replaced on upgrade.
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expandHome } from "./plugin/core.js";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const slash = (p) => p.replace(/\\/g, "/");
export const inside = (file) => { const rel = path.relative(ROOT, path.resolve(expandHome(file))); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)); };

// The files OpenClaw makes in an agent's workspace, with a first-run task beside them (BOOTSTRAP.md), unless all four are there.
export const WORKSPACE_FILES = ["AGENTS.md", "SOUL.md", "IDENTITY.md", "USER.md"];

// OpenClaw's own state folder for this user, as OpenClaw finds it.
export const stateDir = () => path.resolve(process.env.OPENCLAW_STATE_DIR || path.join(process.env.OPENCLAW_HOME || os.homedir(), ".openclaw"));

// --name value and --name from the command line; an unknown one stops the script.
export function options(known, flags) {
  const found = {};
  const args = process.argv.slice(2);
  while (args.length) {
    const name = args.shift().replace(/^--/, "");
    if (flags.includes(name)) found[name] = true;
    else if (known.includes(name) && args.length) found[name] = args.shift();
    else { console.error(`unknown or incomplete option: --${name}. Options: ${[...known.map((k) => `--${k} <value>`), ...flags.map((f) => `--${f}`)].join(", ")}`); process.exit(2); }
  }
  return found;
}

const quote = (a) => (/^[\w./:\\-]+$/.test(a) ? a : `"${a}"`);
export const commandLine = (args, program = "openclaw") => [program, ...args].map(quote).join(" ");

// Runs openclaw with args. program: another way to start it, the path of its openclaw.mjs. On Windows openclaw is a .cmd
// file, which only a shell starts, so an argument the shell could read differently is refused.
export function openclaw(args, { program, timeout = 90000, cwd = ROOT, env = {} } = {}) {
  const opts = { cwd, encoding: "utf8", timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } };
  let r;
  if (program) r = spawnSync(process.execPath, [program, ...args], opts);
  else if (process.platform === "win32") {
    const odd = args.find((a) => /["%^!\r\n]/.test(a));
    if (odd) return { ok: false, out: "", err: `an argument cmd.exe would change: ${odd}` };
    r = spawnSync(["openclaw", ...args].map(quote).join(" "), { ...opts, shell: true });
  } else r = spawnSync("openclaw", args, opts);
  // timedOut: our own limit stopped it (spawnSync's timeout), so it never wrote its answer.
  return { ok: r.status === 0, code: r.status, out: r.stdout ?? "", err: `${r.stderr ?? ""}${r.error ? ` ${r.error.message}` : ""}`.trim(), timedOut: r.error?.code === "ETIMEDOUT" };
}

// The JSON openclaw printed, or null. A warning line may come before it.
export function json(result) {
  if (!result.ok) return null;
  const at = result.out.search(/^[[{]/m);
  try { return JSON.parse(result.out.slice(at)); } catch { return null; }
}
