import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const PROVE = fileURLToPath(new URL('../scripts/prove.mjs', import.meta.url));

const serve = (status = 200, body = 'hello') =>
  `require('node:http').createServer((q, r) => { r.statusCode = ${status}; r.end('${body}'); }).listen(process.env.PORT);`;

const project = (t, { scripts = {}, files = {}, lock = true, git = true } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'prove-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const manifest = { name: 'sample', version: '1.0.0', scripts: { test: 'node -e 0', start: 'node server.cjs', ...scripts } };
  const all = {
    'package.json': JSON.stringify(manifest),
    ...(lock && { 'package-lock.json': JSON.stringify({ name: 'sample', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'sample', version: '1.0.0' } } }) }),
    'server.cjs': serve(),
    ...files,
  };
  for (const [name, content] of Object.entries(all)) writeFileSync(join(dir, name), content);
  if (git) execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
};

const prove = (dir, args = [], env = {}) =>
  new Promise((settle) => {
    execFile(process.execPath, [PROVE, dir, ...args], { env: { ...process.env, ...env } }, (error, stdout, stderr) =>
      settle({ code: error?.code ?? 0, output: stdout + stderr }));
  });

describe('prove', { concurrency: 6 }, () => {
  it('passes an app that installs, tests and serves', async (t) => {
    const { code, output } = await prove(project(t), ['--expect', 'hello']);
    assert.equal(code, 0, output);
    assert.match(output, /PROVEN: /);
    assert.match(output, /absent +lint/);
  });

  it('fails when the app needs a file git ignores', async (t) => {
    const dir = project(t, { files: { 'local.cjs': '', '.gitignore': 'local.cjs', 'server.cjs': `require('./local.cjs'); ${serve()}` } });
    const { code, output } = await prove(dir);
    assert.equal(code, 1);
    assert.match(output, /NOT PROVEN: serve/);
    assert.match(output, /Cannot find module/);
  });

  it('fails when the app needs a variable only the author has set', async (t) => {
    const dir = project(t, { files: { 'server.cjs': `if (!process.env.SECRET_KEY) throw new Error('SECRET_KEY missing'); ${serve()}` } });
    const { code, output } = await prove(dir, [], { SECRET_KEY: 'set-on-my-machine' });
    assert.equal(code, 1);
    assert.match(output, /SECRET_KEY missing/);
  });

  it('uses .env.example as the documented configuration', async (t) => {
    const dir = project(t, {
      scripts: { start: 'node --env-file=.env server.cjs' },
      files: { '.env.example': 'GREETING=documented\n', 'server.cjs': serve().replace("'hello'", 'process.env.GREETING') },
    });
    const { code, output } = await prove(dir, ['--expect', 'documented']);
    assert.equal(code, 0, output);
  });

  it('fails on a failing test and shows its output', async (t) => {
    const { code, output } = await prove(project(t, { scripts: { test: `node -e "console.log('boom'); process.exit(3)"` } }));
    assert.equal(code, 1);
    assert.match(output, /NOT PROVEN: test/);
    assert.match(output, /\| boom/);
  });

  it('fails when there are no tests', async (t) => {
    const { code, output } = await prove(project(t, { scripts: { test: undefined } }));
    assert.equal(code, 1);
    assert.match(output, /no "test" script/);
  });

  it('fails when the page returns an error', async (t) => {
    const { code, output } = await prove(project(t, { files: { 'server.cjs': serve(500) } }));
    assert.equal(code, 1);
    assert.match(output, /returned 500/);
  });

  it('fails when the expected text is missing', async (t) => {
    const { code, output } = await prove(project(t), ['--expect', 'goodbye']);
    assert.equal(code, 1);
    assert.match(output, /did not contain "goodbye"/);
  });

  it('fails without a lockfile', async (t) => {
    const { code, output } = await prove(project(t, { lock: false }));
    assert.equal(code, 1);
    assert.match(output, /no lockfile/);
  });

  it('runs setup before build, and e2e against the running app', async (t) => {
    const dir = project(t, {
      scripts: {
        setup: `node -e "fs.writeFileSync('made', '')"`,
        build: `node -e "fs.readFileSync('made')"`,
        'test:e2e': `node -e "fetch(process.env.BASE_URL).then((r) => process.exit(r.ok ? 0 : 1))"`,
      },
    });
    const { code, output } = await prove(dir);
    assert.equal(code, 0, output);
    assert.match(output, /ok +test:e2e/);
  });

  it('stops a step that hangs', async (t) => {
    const { code, output } = await prove(project(t, { scripts: { build: 'node -e "setInterval(() => {}, 1000)"' } }), ['--timeout', '12']);
    assert.equal(code, 1);
    assert.match(output, /build +timed out after 12s/);
  });

  it('checks an app with a fixed port, and refuses if the port is taken', async (t) => {
    const probe = createServer((request, response) => response.end()).listen(0);
    await once(probe, 'listening');
    const { port } = probe.address();
    const dir = project(t, { files: { 'server.cjs': serve().replace('process.env.PORT', port) } });
    const taken = await prove(dir, ['--port', String(port)]);
    assert.equal(taken.code, 1);
    assert.match(taken.output, /already running on port/);
    await new Promise((settle) => { probe.close(settle); probe.closeAllConnections(); });
    const free = await prove(dir, ['--port', String(port)]);
    assert.equal(free.code, 0, free.output);
  });

  it('removes only the containers it started', async (t) => {
    const bin = mkdtempSync(join(tmpdir(), 'prove-bin-'));
    t.after(() => rmSync(bin, { recursive: true, force: true }));
    const log = join(bin, 'calls');
    writeFileSync(join(bin, 'docker'), `#!/bin/sh\necho "$COMPOSE_PROJECT_NAME: $*" >> '${log}'\n`);
    chmodSync(join(bin, 'docker'), 0o755);
    const dir = project(t, { scripts: { setup: 'docker compose up -d' }, files: { 'compose.yaml': 'name: authors-own\n' } });
    const { code, output } = await prove(dir, [], { PATH: `${bin}:${process.env.PATH}` });
    assert.equal(code, 0, output);
    const [up, down] = readFileSync(log, 'utf8').trim().split('\n');
    const [name] = up.split(':');
    assert.match(name, /^prove-[a-z0-9]+$/);
    assert.equal(down, `${name}: compose -p ${name} down --volumes`);
  });

  it('says when it cannot run', async (t) => {
    const { code, output } = await prove(project(t, { git: false }));
    assert.equal(code, 2);
    assert.match(output, /not a git repository/);
  });
});
