#!/usr/bin/env node
// Proves an app works for someone who is not its author: copies what git would
// ship to an empty directory, then installs, builds, tests and serves it there.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const HELP = `Usage: node prove.mjs [project-dir] [options]

  --path <path>     URL path to request once the app is up (default: /)
  --expect <text>   text that must appear in that response
  --port <number>   port the app always uses, if it ignores PORT
  --timeout <sec>   limit for each step (default: 600)
  --keep            keep the clean copy for debugging

Exit codes: 0 proven, 1 not proven, 2 cannot run here.
Needs Node 20+, git and a package.json. macOS and Linux.`;

const INSTALL = {
  'package-lock.json': ['npm', 'ci', '--no-audit', '--no-fund'],
  'npm-shrinkwrap.json': ['npm', 'ci', '--no-audit', '--no-fund'],
  'pnpm-lock.yaml': ['pnpm', 'install', '--frozen-lockfile'],
  'yarn.lock': ['yarn', 'install', '--immutable'],
  'bun.lock': ['bun', 'install', '--frozen-lockfile'],
  'bun.lockb': ['bun', 'install', '--frozen-lockfile'],
};

// Anything else the author has exported must be documented in .env.example,
// otherwise the app only works on the author's machine.
const ENV_ALLOWED = /^(PATH|HOME|USER|SHELL|LANG|LC_.*|TMPDIR|TERM|HTTPS?_PROXY|NO_PROXY|NODE_EXTRA_CA_CERTS|npm_config_(registry|cache)|PLAYWRIGHT_BROWSERS_PATH)$/i;

const bail = (message) => {
  console.error(message);
  process.exit(2);
};

const readArgs = () => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        path: { type: 'string', default: '/' },
        expect: { type: 'string' },
        port: { type: 'string' },
        timeout: { type: 'string', default: '600' },
        keep: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    return bail(`${error.message}\n\n${HELP}`);
  }
};

const { values: options, positionals } = readArgs();
if (options.help) {
  console.log(HELP);
  process.exit(0);
}
const limitMs = Number(options.timeout) * 1000;
if (!(limitMs > 0)) bail('--timeout must be a positive number of seconds.');

const source = resolve(positionals[0] ?? '.');
if (!existsSync(join(source, 'package.json'))) {
  bail(`No package.json in ${source}. For other stacks, run the same steps by hand in a fresh clone.`);
}
const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: source, encoding: 'utf8', maxBuffer: 1 << 28 });
if (listed.status !== 0) bail(`${source} is not a git repository. Run "git init" first so ignored files can be told apart.`);

const copy = mkdtempSync(join(tmpdir(), 'prove-'));
// A unique name keeps "docker compose" in the copy away from the author's own
// containers and volumes, even when the compose file sets a project name.
const composeProject = basename(copy).toLowerCase();
const COMPOSE_FILES = ['compose.yaml', 'compose.yml', 'docker-compose.yaml', 'docker-compose.yml'];
const cleanEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => ENV_ALLOWED.test(name))),
  CI: '1',
  COMPOSE_PROJECT_NAME: composeProject,
};
const running = new Set();
const stop = (child) => {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // The process group has already exited.
  }
  running.delete(child);
};
process.on('exit', () => {
  for (const child of running) stop(child);
  if (COMPOSE_FILES.some((name) => existsSync(join(copy, name)))) {
    spawnSync('docker', ['compose', '-p', composeProject, 'down', '--volumes'], { cwd: copy, env: cleanEnv, stdio: 'ignore', timeout: 60_000 });
  }
  if (options.keep) console.log(`Clean copy kept at ${copy}`);
  else rmSync(copy, { recursive: true, force: true, maxRetries: 3 });
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));

for (const file of listed.stdout.split('\0').filter(Boolean)) {
  // git still lists a tracked file after it is deleted from disk.
  if (lstatSync(join(source, file), { throwIfNoEntry: false })) {
    cpSync(join(source, file), join(copy, file), { recursive: true, verbatimSymlinks: true });
  }
}
const envExample = join(copy, '.env.example');
if (existsSync(envExample) && !existsSync(join(copy, '.env'))) cpSync(envExample, join(copy, '.env'));

const { scripts = {} } = JSON.parse(readFileSync(join(copy, 'package.json'), 'utf8'));

const launch = ([command, ...args], env = {}) => {
  const child = spawn(command, args, { cwd: copy, env: { ...cleanEnv, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  running.add(child);
  const state = { child, output: '', done: undefined };
  const collect = (chunk) => { state.output = (state.output + chunk).slice(-20_000); };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  state.done = new Promise((settle) => {
    child.on('error', (error) => { collect(error.message); settle(127); });
    child.on('exit', (code) => settle(code ?? 1));
  });
  return state;
};

const results = [];
const record = (status, name, detail = '') => {
  results.push({ status, name });
  console.log(`${status.padEnd(7)} ${name}${detail ? `  ${detail}` : ''}`);
};
const fail = (name, detail, output = '') => {
  record('FAIL', name, detail);
  const tail = output.trim().split('\n').slice(-40).join('\n');
  if (tail) console.log(tail.replace(/^/gm, '        | '));
};
const finish = () => {
  const failed = results.filter(({ status }) => status === 'FAIL').map(({ name }) => name);
  console.log(failed.length ? `\nNOT PROVEN: ${failed.join(', ')}` : '\nPROVEN: a clean copy installs, passes its checks and serves.');
  process.exit(failed.length ? 1 : 0);
};

const step = async (name, command, env) => {
  const started = Date.now();
  const state = launch(command, env);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; stop(state.child); }, limitMs);
  const code = await state.done;
  clearTimeout(timer);
  stop(state.child);
  const seconds = `${((Date.now() - started) / 1000).toFixed(1)}s`;
  if (code === 0 && !timedOut) record('ok', name, seconds);
  else fail(name, timedOut ? `timed out after ${options.timeout}s` : `exit ${code}, ${seconds}`, state.output);
  return code === 0 && !timedOut;
};

const lockfile = Object.keys(INSTALL).find((name) => existsSync(join(copy, name)));
if (!lockfile) {
  fail('install', 'no lockfile is committed, so other people would get different versions');
  finish();
}
const manager = INSTALL[lockfile][0];
const script = (name, env) => step(name, [manager, 'run', name], env);

console.log(`Proving a clean copy of ${source}\n`);
if (!(await step('install', INSTALL[lockfile]))) finish();
if (scripts.setup && !(await script('setup'))) finish();
if (scripts.build && !(await script('build'))) finish();
if (!scripts.test) fail('test', 'package.json has no "test" script');
await Promise.all(['lint', 'typecheck', 'test'].filter((name) => scripts[name]).map((name) => script(name)));
for (const name of ['lint', 'typecheck']) if (!scripts[name]) record('absent', name);

if (!scripts.start) {
  fail('serve', 'package.json has no "start" script');
  finish();
}
const port = options.port ?? await new Promise((settle) => {
  const server = createServer().listen(0, () => {
    const { port: free } = server.address();
    server.close(() => settle(String(free)));
  });
});
const baseUrl = `http://localhost:${port}`;
if (options.port && await fetch(baseUrl).then(() => true, () => false)) {
  fail('serve', `something else is already running on port ${port}, so stop it first`);
  finish();
}
const app = launch([manager, 'run', 'start'], { PORT: port });
let exitCode;
app.done.then((code) => { exitCode = code; });

const request = async () => {
  try {
    const response = await fetch(new URL(options.path, baseUrl), { signal: AbortSignal.timeout(10_000) });
    return { status: response.status, body: await response.text() };
  } catch {
    return undefined;
  }
};
const deadline = Date.now() + Math.min(limitMs, 60_000);
let reply;
while (!reply && exitCode === undefined && Date.now() < deadline) {
  reply = await request();
  if (!reply) await new Promise((wake) => setTimeout(wake, 250));
}

if (!reply) {
  fail('serve', exitCode === undefined ? `no answer on PORT=${port} within ${Math.min(limitMs, 60_000) / 1000}s` : `"start" exited with ${exitCode}`, app.output);
} else if (reply.status >= 400) {
  fail('serve', `GET ${options.path} returned ${reply.status}`, app.output);
} else if (options.expect && !reply.body.includes(options.expect)) {
  fail('serve', `GET ${options.path} did not contain "${options.expect}"`);
} else {
  record('ok', 'serve', `GET ${options.path} returned ${reply.status}`);
  if (scripts['test:e2e']) await script('test:e2e', { BASE_URL: baseUrl, PORT: port });
  else record('absent', 'test:e2e');
}
finish();
