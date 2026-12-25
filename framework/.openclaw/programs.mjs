// App Director for OpenClaw: the programs the workflow and the app's stack need, and where they are. setup.mjs saves their
// folders for the project's agents, and doctor.mjs tries each as an agent finds it. framework-owned: replaced on upgrade.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT, inside, slash } from "./openclaw.mjs";
import { findBash } from "./plugin/core.js";

const WINDOWS = process.platform === "win32";
const WINDIR = process.env.SystemRoot ?? "C:\\Windows";

// names: any of them will do. args: what it is run with to see that it works; none, and it only has to be there.
// get: how to install it. optional: the workflow does without it.
export function programs() {
  const git = WINDOWS ? "winget install Git.Git" : "your package manager, or https://git-scm.com";
  const all = [
    { name: "git", args: ["--version"], get: git },
    { name: "bash", args: ["--version"], get: git },
    { name: "grep and the other Unix tools", names: ["grep"], args: ["--version"], get: git },
    { name: "node", args: ["--version"], get: "https://nodejs.org" },
    { name: "gitleaks", args: ["version"], get: { win32: "winget install gitleaks", darwin: "brew install gitleaks" }[process.platform] ?? "https://github.com/gitleaks/gitleaks/releases" },
    { name: "gh", args: ["--version"], get: "https://cli.github.com, for work with GitHub", optional: true },
  ];
  const cfg = path.join(ROOT, "tools", "check.cfg"), has = (file) => fs.existsSync(path.join(ROOT, file));
  const stack = /^\[project\]\s*$[\s\S]*?^stack\s*=\s*([\w-]+)/m.exec(fs.existsSync(cfg) ? fs.readFileSync(cfg, "utf8") : "")?.[1];
  if (stack === "typescript" || stack === "ts") {
    all.push({ name: "npm", args: ["--version"], get: "https://nodejs.org" });
    if (has("pnpm-lock.yaml")) all.push({ name: "pnpm", args: ["--version"], get: "npm install -g pnpm" });
    if (has("yarn.lock")) all.push({ name: "yarn", args: ["--version"], get: "npm install -g yarn" });
  }
  if (stack === "flutter") all.push({ name: "flutter", args: ["--version"], get: "https://docs.flutter.dev/get-started" });
  // Windows has a python that only opens the Microsoft Store, so it is run to know.
  if (stack === "python") all.push({ name: "python with pytest", names: ["python"], args: ["-m", "pytest", "--version"], get: "https://www.python.org, then python -m pip install pytest" });
  else all.push({ name: "python", names: ["python", "python3"], args: ["-c", "print(1)"], get: "https://www.python.org, for scripts an agent writes", optional: true });
  return all;
}

const same = (a, b) => { const [x, y] = [a, b].map((p) => path.resolve(p)); return WINDOWS ? x.toLowerCase() === y.toLowerCase() : x === y; };
const isSystem = (dir) => (WINDOWS ? !path.relative(WINDIR, dir).startsWith("..") && !path.isAbsolute(path.relative(WINDIR, dir)) : ["/usr/bin", "/bin", "/usr/sbin", "/sbin"].includes(path.resolve(dir)));

// The files these names stand for in these folders, in the order a shell finds them.
function files(names, folders) {
  const endings = WINDOWS ? [".com", ".exe", ".bat", ".cmd"] : [""];
  return names.flatMap((n) => folders.flatMap((dir) => endings.map((e) => path.join(dir, n + e)))).filter((f) => {
    // Windows can't follow the links in WindowsApps, where a real Python can be too, so there the link itself will do.
    try { fs.accessSync(f, fs.constants.X_OK); return !(WINDOWS ? fs.lstatSync(f) : fs.statSync(f)).isDirectory(); } catch { return false; }
  });
}

function works(file, args, folders) {
  // Windows' own bash is WSL's, which sees other paths and programs.
  if (WINDOWS && /[\\/]bash\.exe$/i.test(file) && (isSystem(path.dirname(file)) || /[\\/]WindowsApps[\\/]/i.test(file))) return false;
  if (!args) return true;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== "PATH"));
  const opts = { cwd: ROOT, stdio: "ignore", timeout: 60000, windowsHide: true, env: { ...env, PATH: folders.join(path.delimiter) } };
  const r = /\.(bat|cmd)$/i.test(file) ? spawnSync(`"${file}" ${args.join(" ")}`, { ...opts, shell: true }) : spawnSync(file, args, opts);
  return r.status === 0 || r.error?.code === "ETIMEDOUT"; // one that is only slow to start is there
}

// Looks for the programs in this terminal's PATH, whose folders OpenClaw may not have in its own. keep: the folders these agents
// already have. Gives each program with its file (or none), and all folders to save: those kept, and each program's own
// outside the system's.
export function findPrograms(keep = [], also = []) {
  let gits = []; // bash and the Unix tools, which Git for Windows leaves out of the PATH
  if (WINDOWS) try { const bin = path.dirname(findBash()); gits = [bin, path.join(bin, "..", "usr", "bin")]; } catch { /* listed as missing */ }
  // fnm gives each terminal a folder of its own, a link that is soon gone.
  const real = (dir) => { try { return /fnm_multishells/.test(dir) ? fs.realpathSync(dir) : dir; } catch { return dir; } };
  const search = [...keep, ...gits, ...(process.env.PATH ?? "").split(path.delimiter).filter((d) => path.isAbsolute(d)).map(real)];
  // A folder of the project is one the agents write to. Only a Python environment is taken from there, and searched last.
  const outside = search.filter((d) => !inside(d));
  const found = [...programs(), ...also.map((name) => ({ name, get: "its own site" }))].map((p) => {
    const names = p.names ?? [p.name], python = names.includes("python");
    return { ...p, file: files(names, python ? search : outside).find((f) => works(f, p.args, search)) };
  });
  const own = [...gits, ...found.filter((p) => p.file).map((p) => path.dirname(p.file)).sort((a, b) => inside(a) - inside(b))];
  const folders = [...keep];
  for (const dir of own) if (!isSystem(dir) && !folders.some((f) => same(f, dir))) folders.push(slash(dir));
  return { found, folders };
}

// The PATH of a program the system starts by itself, which is the least OpenClaw has: the machine's PATH on Windows.
function systemPath() {
  if (!WINDOWS) return ["/usr/bin", "/bin", "/usr/sbin", "/sbin"];
  const key = "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment";
  const out = spawnSync(path.join(WINDIR, "System32", "reg.exe"), ["query", key, "/v", "Path"], { encoding: "utf8", windowsHide: true }).stdout ?? "";
  const value = /REG_(?:EXPAND_)?SZ\s+(.*)/.exec(out)?.[1].trim() ?? `${WINDIR}\\System32;${WINDIR}`;
  return value.replace(/%(\w+)%/g, (all, n) => process.env[n] ?? all).split(";").filter(Boolean);
}

// The programs that don't run for an agent with these folders. An agent gets the first file of that name, so only that one counts.
export function missing(folders) {
  const all = [...folders, ...systemPath()];
  return programs().filter((p) => !(p.names ?? [p.name]).some((n) => { const [first] = files([n], all); return first && works(first, p.args, all); }));
}
