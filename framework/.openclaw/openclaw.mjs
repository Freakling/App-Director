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

// OpenClaw summarises a long conversation, and stops when the model gives no output for this many seconds (180 unless the
// human sets it). A slow model on the human's own machine can need longer than that to read a full conversation, and the agent
// then goes silent with no message in the chat.
export const SUMMARY_LIMIT = "agents.defaults.compaction.timeoutSeconds", SUMMARY_SECONDS = 900;

// Whether an address is this computer's or one of the human's own network, a VPN's (100.64.0.0/10) included.
export function ownNetwork(url) {
  let host;
  try { host = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase(); } catch { return false; }
  if (/^[\d.]+$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    return a === 127 || a === 10 || host === "0.0.0.0" || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
  }
  if (host.includes(":")) return host === "::1" || /^f[cd]|^fe[89ab]/.test(host);
  return !host.includes(".") || /\.(local|lan|internal|localhost|home\.arpa|ts\.net)$/.test(host);
}

// The models served there, while OpenClaw's limit is at its default or lower; none when the human raised it. It asks for each
// provider's address only, since the rest of its settings may hold a key.
export function slowSummaries(models, agents, run) {
  const seconds = agents.defaults?.compaction?.timeoutSeconds ?? 180;
  if (seconds > 180) return { seconds, models: [] };
  const own = {};
  const isOwn = (provider) => {
    if (!/^[\w-]+$/.test(provider)) return false;
    const r = run(["config", "get", `models.providers.${provider}.baseUrl`, "--json"]);
    const url = r.ok && /^"?(https?:\/\/[^"\s]+)"?\s*$/m.exec(r.out)?.[1];
    return url ? ownNetwork(url) : /^(ollama|lmstudio|llama-cpp|vllm|sglang)$/.test(provider);
  };
  return { seconds, models: [...new Set(models.filter(Boolean))].filter((m) => { const p = m.split("/")[0]; return (own[p] ??= isOwn(p)); }) };
}

// The JSON openclaw printed, or null. A warning line may come before it.
export function json(result) {
  if (!result.ok) return null;
  const at = result.out.search(/^[[{]/m);
  try { return JSON.parse(result.out.slice(at)); } catch { return null; }
}
