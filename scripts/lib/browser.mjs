// Helpers around the agent-browser CLI (https://agent-browser.dev), shared by the review,
// capture and measurement scripts. Install it once with `npm install -g agent-browser`
// followed by `agent-browser install`; see docs/development.md.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const CLI = 'agent-browser';
const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_BUFFER = 64 * 1024 * 1024;
const execFileAsync = promisify(execFile);

/** Repository root, so scripts work from any working directory. */
export const root = fileURLToPath(new URL('../../', import.meta.url));
/** Resolves a repository-relative path. */
export const fromRoot = (...segments) => resolve(root, ...segments);

/** Creates an empty directory under the OS temp dir (for throwaway Chrome profiles). */
export const tempDir = prefix => mkdtemp(join(tmpdir(), `${prefix}-`));
export const removeDir = path => rm(path, { recursive: true, force: true });

function failure(error) {
  if (error.code === 'ENOENT') {
    return new Error(
      `${CLI} not found. Install it with \`npm install -g ${CLI} && ${CLI} install\` (see docs/development.md).`,
    );
  }
  return error;
}

function parse(stdout) {
  const response = JSON.parse(stdout);
  if (!response.success) throw new Error(JSON.stringify(response.error));
  return response.data;
}

/**
 * Chrome's own arguments, one a line. agent-browser opens a window, which takes the focus, as soon
 * as an extension is loaded, `--headed false` or not; Chrome runs extensions without one too, so
 * ask it directly. Without a window macOS puts Chrome to sleep (App Nap): it then draws one frame
 * a second. The last two keep this one process awake.
 * It also has no screen to take a scale factor from: scripts about Retina rendering ask for one with
 * `--args --force-device-scale-factor=2`, as Paper does not follow the one `set viewport` emulates.
 */
const LAUNCH = ['--headless=new', '-NSAppSleepDisabled', 'YES'];
/** Adds LAUNCH to the command that starts the browser, next to the `--args` it may have already. */
const launching = rest => {
  const own = rest.indexOf('--args');
  if (own === -1) return ['--args', LAUNCH.join('\n'), ...rest];
  return rest.with(own + 1, [...LAUNCH, rest[own + 1]].join('\n'));
};
const args = (session, rest) => ['--session', session, '--json', ...rest];

/**
 * The page takes a new viewport a moment later, a second on a busy machine; until then its
 * layout is the old one, and a click lands where the control used to be.
 */
const resized = ([command, setting, width, height]) =>
  command === 'set' &&
  setting === 'viewport' &&
  `innerWidth===${Number(width)}&&innerHeight===${Number(height)}`;

/** Commands that aim at where an element is now: one that still moves is missed. */
const aims = ([command, ...rest]) =>
  command === 'click' ||
  command === 'hover' ||
  (command === 'find' && rest.some(word => ['click', 'hover', 'fill'].includes(word)));
/** Truthy when every control stayed where it was for 100 ms. */
const AT_REST = `(async()=>{
  const places=()=>[...document.querySelectorAll('button,a,input,select,[role]')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width]}).join();
  const before=places();
  await new Promise(done=>setTimeout(done,100));
  await new Promise(done=>requestAnimationFrame(done));
  return places()===before;
})()`;

/**
 * Synchronous agent-browser session. `name` is suffixed with the process id so parallel runs
 * do not share a browser.
 */
export function browserSession(name, { timeout = DEFAULT_TIMEOUT_MS } = {}) {
  const session = `${name}-${process.pid}`;
  let launched = false;
  const run = (...rest) => {
    if (aims(rest)) run('wait', '--fn', AT_REST);
    let stdout;
    const command = launched ? rest : launching(rest);
    launched = true;
    try {
      stdout = execFileSync(CLI, args(session, command), {
        encoding: 'utf8',
        timeout,
        maxBuffer: MAX_BUFFER,
      });
    } catch (error) {
      throw failure(error);
    }
    const data = parse(stdout);
    const applied = resized(rest);
    if (applied) run('wait', '--fn', applied);
    return data;
  };
  const evaluate = code => run('eval', code).result;
  return {
    session,
    run,
    evaluate,
    /** Waits until a page expression is truthy. */
    waitFor: code => run('wait', '--fn', code),
    /** Waits inside the page, keeping the page's timers in step. */
    sleep: ms => evaluate(`new Promise(r=>setTimeout(r,${ms}))`),
    screenshot: path => run('screenshot', path),
    errors: () => run('errors').errors,
    /** Closes the browser; never throws, so it is safe in `finally`. */
    close: () => {
      try {
        run('close');
      } catch {
        // Already closed or never opened.
      }
    },
  };
}

/**
 * Asynchronous variant for scripts that serve fixtures from an in-process HTTP server,
 * which a blocking call would starve.
 */
export function browserSessionAsync(name, { timeout = DEFAULT_TIMEOUT_MS } = {}) {
  const session = `${name}-${process.pid}`;
  let launched = false;
  const run = async (...rest) => {
    if (aims(rest)) await run('wait', '--fn', AT_REST);
    let stdout;
    const command = launched ? rest : launching(rest);
    launched = true;
    try {
      ({ stdout } = await execFileAsync(CLI, args(session, command), {
        encoding: 'utf8',
        timeout,
        maxBuffer: MAX_BUFFER,
      }));
    } catch (error) {
      throw failure(error);
    }
    const data = parse(stdout);
    const applied = resized(rest);
    if (applied) await run('wait', '--fn', applied);
    return data;
  };
  const evaluate = async code => (await run('eval', code)).result;
  return {
    session,
    run,
    evaluate,
    waitFor: code => run('wait', '--fn', code),
    sleep: ms => evaluate(`new Promise(r=>setTimeout(r,${ms}))`),
    screenshot: path => run('screenshot', path),
    errors: async () => (await run('errors')).errors,
    close: () => run('close').catch(() => {}),
  };
}
