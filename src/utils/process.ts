import { spawn, spawnSync } from 'child_process';
import type { ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';
import type { SpawnSyncReturns, StdioOptions } from 'child_process';

const IS_WINDOWS = process.platform === 'win32';
const NEEDS_QUOTES = /[\s"&|<>^()%!]/;

export interface RunCommandOptions {
  inherit?: boolean;
  // stdout captured, stdin and stderr on the terminal: the tool's progress and prompts stay visible
  // and the result it prints (a deploy URL) comes back in `stdout`
  captureStdout?: boolean;
  timeoutMs?: number;
}

function quoteWindowsArg(arg: string): string {
  if (arg.length > 0 && !NEEDS_QUOTES.test(arg)) return arg;
  return `"${arg.replace(/"/g, '\\"')}"`;
}

// On Windows, npm/npx/code are .cmd scripts: since Node 18.20/20.12 spawning them without a shell
// throws EINVAL. Instead of `shell: true`, call cmd.exe explicitly with quoted args (the same thing
// Node does internally, but without string-concatenating unescaped args).
export function runCommand(bin: string, args: string[], options: RunCommandOptions = {}): SpawnSyncReturns<string> {
  const { inherit = false, captureStdout = false, timeoutMs } = options;
  const stdio: StdioOptions = captureStdout ? ['inherit', 'pipe', 'inherit'] : inherit ? 'inherit' : 'pipe';
  const common = {
    encoding: 'utf-8' as const,
    cwd: process.cwd(),
    stdio,
    timeout: timeoutMs,
  };

  if (!IS_WINDOWS) return spawnSync(bin, args, common);

  const commandLine = [bin, ...args].map(quoteWindowsArg).join(' ');
  return spawnSync('cmd.exe', ['/d', '/s', '/c', `"${commandLine}"`], {
    ...common,
    windowsVerbatimArguments: true,
  });
}

export function commandSucceeded(result: SpawnSyncReturns<string>): boolean {
  return !result.error && result.status === 0;
}

// True when the executable is on the PATH (or the given path exists). Asks the OS (`where` / `which`)
// instead of running the tool: through `cmd /c` an unknown command exits with 1 like any failure,
// and the "not recognized" message is localized (with broken accents on a Portuguese Windows).
export function commandExists(bin: string): boolean {
  if (path.isAbsolute(bin) || /[\\/]/.test(bin)) {
    return ['', '.exe', '.cmd', '.bat'].some((extension) => fs.existsSync(`${bin}${extension}`));
  }

  const result = spawnSync(IS_WINDOWS ? 'where' : 'which', [bin], { encoding: 'utf-8', stdio: 'pipe' });
  return !result.error && result.status === 0;
}

// Opens a local file (an HTML report) with the system's default app. No shell: explorer/open/xdg-open
// receive the path as a single argument. explorer.exe exits with 1 even when it worked, so the
// result is not checked on Windows.
export function openInDefaultApp(filePath: string): boolean {
  const bin = IS_WINDOWS ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const result = spawnSync(bin, [filePath], { stdio: 'ignore', timeout: 15_000 });
  return !result.error && (IS_WINDOWS || result.status === 0);
}

// Long-running command with piped output (kvasir watch -- npm run dev). Same rules as runCommand:
// no shell; on Windows cmd.exe /d /s /c with escaped args so .cmd scripts work.
export function spawnCommand(bin: string, args: string[]): ChildProcess {
  const options = { cwd: process.cwd(), stdio: ['inherit', 'pipe', 'pipe'] as ('inherit' | 'pipe')[], env: { ...process.env, FORCE_COLOR: '1' } };
  if (!IS_WINDOWS) return spawn(bin, args, options);

  const commandLine = [bin, ...args].map(quoteWindowsArg).join(' ');
  return spawn('cmd.exe', ['/d', '/s', '/c', `"${commandLine}"`], { ...options, windowsVerbatimArguments: true });
}

// On Windows child.kill() only ends cmd.exe and leaves what it started (npx → node → Metro) running:
// taskkill /T ends the whole tree.
export function killProcessTree(pid: number): void {
  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', timeout: 10_000 });
    return;
  }
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

const GUARD_POLL_MS = 1000;
// Runs as a separate node process: when the parent disappears without its exit handlers running
// (killed from outside), it ends the child's tree; when the child ends first, it just exits.
// On Windows Node keeps its direct child (cmd.exe) in a job that dies with the parent, so cmd.exe is
// already gone and taskkill /T no longer reaches what it started (npx → node → Metro). Those orphans
// still carry cmd.exe as their recorded parent: found from the process list, limited to processes
// created after the guard started (a reused PID cannot match).
const GUARD_SCRIPT = `
const [parent, child, windows] = process.argv.slice(1).map(Number);
const { spawnSync } = require('child_process');
const since = Date.now() - 5000;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
function treeOf(root) {
  const listing = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | ForEach-Object { [string]$_.ProcessId + " " + $_.ParentProcessId + " " + $_.CreationDate.ToUniversalTime().ToString("yyyy-MM-dd\\'T\\'HH:mm:ss.fff\\'Z\\'") }'],
    { encoding: 'utf8', windowsHide: true }).stdout || '';
  const rows = listing.split(/\\r?\\n/).map((line) => line.trim().split(' ')).filter((row) => row.length === 3)
    .map(([pid, ppid, created]) => ({ pid: Number(pid), ppid: Number(ppid), created: Date.parse(created) }))
    .filter((row) => row.created >= since);
  const found = [];
  const queue = [root];
  while (queue.length) {
    const current = queue.shift();
    for (const row of rows) if (row.ppid === current && !found.includes(row.pid)) { found.push(row.pid); queue.push(row.pid); }
  }
  return found;
}
setInterval(() => {
  if (alive(parent)) { if (!alive(child)) process.exit(0); return; }
  if (windows) for (const pid of [child, ...treeOf(child)]) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else { try { process.kill(child, 'SIGTERM'); } catch {} }
  process.exit(0);
}, ${GUARD_POLL_MS});
`;

// A process killed from outside (Task Manager, taskkill without /T, a closed tool) runs no exit
// handler, so the cleanup has to live in another process.
export function killTreeWhenParentDies(childPid: number): void {
  const guard = spawn(process.execPath, ['-e', GUARD_SCRIPT, String(process.pid), String(childPid), IS_WINDOWS ? '1' : '0'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  guard.unref();
}
