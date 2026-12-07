#!/usr/bin/env node
/* Room OS agent · ISMD 4C
 * node agent.js --server https://... --room 4C --seat 3 --token XXXX [--allow-install] [--allow-power]
 * Zero dependencies. Node 18+. Only whitelisted actions are executed.
 */
const os = require("os"), fs = require("fs"), path = require("path"), { exec } = require("child_process");
const VERSION = "1.2.0";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > -1 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : true) : (process.env["ROOMOS_" + n.toUpperCase().replace(/-/g, "_")] || d); };
const SERVER = String(arg("server", "https://room-os-4c.vercel.app")).replace(/\/$/, "");
const ROOM = String(arg("room", "4C")), SEAT = parseInt(arg("seat", "0")), TOKEN = String(arg("token", ""));
const INTERVAL = parseInt(arg("interval", "5")) * 1000;
const ALLOW_INSTALL = !!arg("allow-install", false), ALLOW_POWER = !!arg("allow-power", false);
if (!SEAT || !TOKEN) { console.error("Хэрэглээ: node agent.js --seat <1-25> --token <room token> [--room 4C] [--server URL]"); process.exit(1); }
const PC_ID = `${ROOM}-${String(SEAT).padStart(2, "0")}`;
const isWin = process.platform === "win32", isMac = process.platform === "darwin";
let power = "on";

const sh = (cmd, t = 15000) => new Promise((res) => exec(cmd, { timeout: t, windowsHide: true, maxBuffer: 4 << 20 }, (e, so, se) => res({ ok: !e, out: (String(so || "") + String(se || "")).trim() })));
const ver = (s) => { const m = String(s).match(/(\d+\.\d+(\.\d+)?)/); return m ? m[1] : ""; };

async function detectTools() {
  const t = { node: process.version.replace(/^v/, "") };
  const probes = { npm: "npm -v", git: "git --version", eas: "eas --version", python: isWin ? "python --version" : "python3 --version", vscode: "code --version", java: "java -version", docker: "docker --version" };
  await Promise.all(Object.entries(probes).map(async ([k, c]) => { const r = await sh(c, 20000); const v = r.ok ? ver(r.out) : ""; if (v) t[k] = v; }));
  const asPaths = isWin ? ["C:\\Program Files\\Android\\Android Studio", path.join(process.env.LOCALAPPDATA || "", "Programs", "Android Studio")]
    : isMac ? ["/Applications/Android Studio.app"] : ["/opt/android-studio", path.join(os.homedir(), "android-studio"), "/snap/android-studio"];
  if (asPaths.some((p) => p && fs.existsSync(p))) t.android_studio = "installed";
  if (!t.vscode && isMac && fs.existsSync("/Applications/Visual Studio Code.app")) t.vscode = "installed";
  if (!t.vscode && isWin && fs.existsSync(path.join(process.env.LOCALAPPDATA || "", "Programs", "Microsoft VS Code"))) t.vscode = "installed";
  return t;
}
let prevCpu = os.cpus();
function cpuPct() {
  const cur = os.cpus(); let idle = 0, total = 0;
  cur.forEach((c, i) => { const p = prevCpu[i] || c; const d = (k) => c.times[k] - p.times[k]; const tt = d("user") + d("nice") + d("sys") + d("idle") + d("irq"); total += tt; idle += d("idle"); });
  prevCpu = cur; return total ? Math.round((1 - idle / total) * 1000) / 10 : 0;
}
function disk() {
  try { const s = fs.statfsSync(isWin ? (process.env.SystemDrive || "C:") + "\\" : "/"); return { total: s.blocks * s.bsize / 1e9, free: s.bavail * s.bsize / 1e9 }; } catch { return { total: null, free: null }; }
}
async function latency() {
  const t0 = Date.now();
  try { const c = new AbortController(); const tm = setTimeout(() => c.abort(), 4000); await fetch("https://www.google.com/generate_204", { signal: c.signal }); clearTimeout(tm); return { internet: true, ms: Date.now() - t0 }; }
  catch { return { internet: false, ms: null }; }
}
async function idleSec() {
  if (isMac) { const r = await sh("ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print $NF; exit}'"); const n = parseInt(r.out); return isNaN(n) ? null : Math.round(n / 1e9); }
  if (isWin) {
    const ps = "Add-Type 'using System;using System.Runtime.InteropServices;public class I{[StructLayout(LayoutKind.Sequential)]public struct L{public uint s;public uint t;}[DllImport(\\\"user32.dll\\\")]public static extern bool GetLastInputInfo(ref L l);public static uint G(){L l=new L();l.s=8;GetLastInputInfo(ref l);return ((uint)Environment.TickCount-l.t)/1000;}}';[I]::G()";
    const r = await sh(`powershell -NoProfile -Command "${ps}"`); const n = parseInt(r.out); return isNaN(n) ? null : n;
  }
  const r = await sh("xprintidle 2>/dev/null"); const n = parseInt(r.out); return isNaN(n) ? Math.round(os.uptime() > 0 ? 0 : 0) : Math.round(n / 1000);
}
const post = async (p, body) => {
  const r = await fetch(SERVER + p, { method: "POST", headers: { "Content-Type": "application/json", "x-room-token": TOKEN }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || r.status); return d;
};

const ACTIONS = {
  rescan: async () => { tools = await detectTools(); toolsAt = Date.now(); return { ok: true, out: "Хэрэгслүүд: " + Object.entries(tools).map(([k, v]) => `${k} ${v}`).join(", ") }; },
  install_eas: async () => { const r = await sh("npm i -g eas-cli", 300000); tools = await detectTools(); return { ok: r.ok && !!tools.eas, out: r.ok ? `eas-cli ${tools.eas || "?"} суулаа` : r.out.slice(-800) }; },
  clean_cache: async () => { const before = disk().free; const r = await sh("npm cache clean --force", 120000); const after = disk().free; return { ok: r.ok, out: `npm кэш цэвэрлэлээ (+${Math.max(0, after - before).toFixed(2)}GB)` }; },
  install_node: async () => {
    const cmd = isWin ? "winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements" : isMac ? "brew install node@22" : null;
    if (!cmd) return { ok: false, out: "Linux: nvm install 22 гэж гараар суулгана уу" };
    if (!ALLOW_INSTALL) return { ok: false, out: `Аюулгүй горим: --allow-install асаагүй тул суулгасангүй. Команд: ${cmd}` };
    const r = await sh(cmd, 600000); return { ok: r.ok, out: r.out.slice(-800) };
  },
  sleep: async () => {
    if (!ALLOW_POWER) { power = "sleep"; return { ok: true, out: "Sleep горим (симуляц: --allow-power асаагүй)" }; }
    const cmd = isWin ? "rundll32.exe powrprof.dll,SetSuspendState 0,1,0" : isMac ? "pmset sleepnow" : "systemctl suspend";
    setTimeout(() => sh(cmd), 1500); power = "sleep"; return { ok: true, out: "Sleep горимд орж байна" };
  },
  wake: async () => { power = "on"; return { ok: true, out: "Асаалттай горимд шилжлээ" }; },
};

let tools = {}, toolsAt = 0, busy = false;
async function beat() {
  if (!toolsAt || Date.now() - toolsAt > 60000) { tools = await detectTools(); toolsAt = Date.now(); }
  const d = disk(), net = await latency(), idle = await idleSec();
  const body = {
    room: ROOM, seat: SEAT, hostname: os.hostname(), platform: process.platform,
    os: `${isWin ? "Windows" : isMac ? "macOS" : "Linux"} ${os.release()}`, cpu_model: (os.cpus()[0] || {}).model,
    ram_gb: os.totalmem() / 1e9, ram_pct: Math.round((1 - os.freemem() / os.totalmem()) * 1000) / 10, cpu_pct: cpuPct(),
    disk_gb: d.total, disk_free_gb: d.free, internet: net.internet, latency_ms: net.ms, idle_sec: idle, power,
    agent_version: VERSION, tools,
  };
  await post("/api/agent/heartbeat", body);
  return body;
}
async function poll() {
  if (busy) return; busy = true;
  try {
    const { commands } = await post("/api/agent/commands", { pc_id: PC_ID });
    for (const c of commands || []) {
      const fn = ACTIONS[c.action];
      console.log(`▶ ${c.action}`);
      const r = fn ? await fn().catch((e) => ({ ok: false, out: String(e) })) : { ok: false, out: "Зөвшөөрөгдөөгүй команд" };
      console.log(`${r.ok ? "✔" : "✖"} ${r.out}`);
      await post("/api/agent/result", { id: c.id, ok: r.ok, output: r.out });
      if (c.action !== "sleep") toolsAt = 0;
      await beat().catch(() => {});
    }
  } catch (e) { console.error("poll:", e.message); } finally { busy = false; }
}
(async () => {
  console.log(`\n  Room OS agent v${VERSION}  ·  ${PC_ID}  ·  ${os.hostname()}\n  → ${SERVER}\n`);
  const tick = async () => {
    try { const b = await beat(); process.stdout.write(`\r● online  CPU ${b.cpu_pct}%  RAM ${b.ram_pct}%  disk ${b.disk_free_gb?.toFixed(1)}GB  ping ${b.latency_ms ?? "–"}ms  tools ${Object.keys(tools).length}   `); }
    catch (e) { console.error("\nheartbeat:", e.message); }
    poll();
  };
  await tick(); setInterval(tick, INTERVAL); setInterval(poll, 2000);
})();
