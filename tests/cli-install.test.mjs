// TDD 循环 7：全局安装与 sdd 别名注册（FR-10 / FR-06 / DEC-05）
// @spec FR-10
// @spec FR-06
// @decision DEC-05
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { buildShims, DEFAULT_ALIAS, installGlobal, isInPath, validateAlias } from '../src/install.mjs';
import { main } from '../bin/scaffold.mjs';

const CLI = resolve('bin/scaffold.mjs');
const ROOT = resolve('.');
const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-install-'));
  dirs.push(root);
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});
function run(args, cwd = ROOT) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });
}

describe('TDD 循环 7 [FR-10][FR-06][DEC-05] 全局安装与别名注册', () => {
  it('FR-10 | 默认别名为 sdd，安装自包含复制运行时且不复制开发测试', () => {
    assert.equal(DEFAULT_ALIAS, 'sdd');
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    mkdirSync(binDir);
    const result = installGlobal({ sourceDir: ROOT, installDir, binDir, env: { PATH: binDir } });
    assert.equal(result.ok, true, result.errors.join('; '));
    for (const rel of ['bin/scaffold.mjs', 'src/generate.mjs', 'src/install.mjs', 'src/templates.mjs', 'assets/superpowers/SKILL.md', 'package.json']) {
      assert.equal(existsSync(join(installDir, rel)), true, `缺少 ${rel}`);
    }
    assert.equal(existsSync(join(installDir, 'tests')), false);
    const shimName = process.platform === 'win32' ? 'sdd.cmd' : 'sdd';
    assert.equal(readFileSync(join(binDir, shimName), 'utf8').includes(join(installDir, 'bin/scaffold.mjs')), true);
  });

  it('FR-10 | Windows 生成 .cmd 与 bash shim，POSIX 生成可执行 sh', () => {
    const win = buildShims({ alias: 'sdd', entryPath: 'C:\\Users\\Me\\.sdd-scaffold-cli\\bin\\scaffold.mjs', platform: 'win32' });
    assert.deepEqual(win.map((s) => s.path).sort(), ['sdd', 'sdd.cmd']);
    assert.match(win.find((s) => s.path === 'sdd.cmd').content, /@echo off[\s\S]*node "C:\\/);
    assert.match(win.find((s) => s.path === 'sdd').content, /exec node/);
    const posix = buildShims({ alias: 'sdd', entryPath: '/home/me/.sdd-scaffold-cli/bin/scaffold.mjs', platform: 'linux' });
    assert.deepEqual(posix.map((s) => s.path), ['sdd']);
    assert.equal(posix[0].mode, 0o755);
    assert.equal(posix[0].content.includes('#!/usr/bin/env sh'), true);
  });

  it('FR-06 | install --dry-run 只打印计划不落盘', () => {
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    const result = run(['install', '--install-dir', installDir, '--bin-dir', binDir, '--dry-run']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /dry-run/);
    assert.equal(existsSync(installDir), false);
    assert.equal(existsSync(binDir), false);
  });

  it('FR-10 | 重复安装幂等；外部同名命令默认拒绝，--force 才覆盖', () => {
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    const opts = { sourceDir: ROOT, installDir, binDir, env: { PATH: binDir } };
    assert.equal(installGlobal(opts).ok, true);
    assert.equal(installGlobal(opts).ok, true);

    mkdirSync(binDir, { recursive: true });
    writeFileSync(join(binDir, 'sdd'), '#!/usr/bin/env sh\necho other\n', 'utf8');
    const conflict = installGlobal({ ...opts, force: false });
    assert.equal(conflict.ok, false);
    assert.match(conflict.errors.join('; '), /已存在/);
    assert.equal(installGlobal({ ...opts, force: true }).ok, true);
  });

  it('FR-10 | 非法别名被拒绝，防止路径穿越', () => {
    for (const alias of ['../evil', 'a/b', '1bad', '']) {
      assert.throws(() => validateAlias(alias), /别名/);
    }
    assert.equal(validateAlias('my_sdd-2'), 'my_sdd-2');
  });

  it('DEC-05 | bin 目录不在 PATH 时输出修复提示，不擅自修改系统环境变量', () => {
    const before = process.env.PATH;
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    const result = installGlobal({ sourceDir: ROOT, installDir, binDir, env: { PATH: join(root, 'unrelated') } });
    assert.equal(result.ok, true);
    assert.equal(result.inPath, false);
    assert.match(result.hint, /PATH/);
    assert.equal(process.env.PATH, before);
    assert.equal(isInPath(binDir, { PATH: join(root, 'unrelated') }), false);
  });

  it('FR-10 | 全局安装后从任意工作目录执行 shim 可就地创建项目', () => {
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    const result = installGlobal({ sourceDir: ROOT, installDir, binDir, env: { PATH: binDir } });
    assert.equal(result.ok, true);
    const work = join(root, 'anywhere');
    mkdirSync(work);
    const shim = process.platform === 'win32'
      ? spawnSync('cmd.exe', ['/c', join(binDir, 'sdd.cmd'), 'create', 'demo'], { cwd: work, encoding: 'utf8' })
      : spawnSync('sh', [join(binDir, 'sdd'), 'create', 'demo'], { cwd: work, encoding: 'utf8' });
    assert.equal(shim.status, 0, `${shim.stderr} ${shim.stdout}`);
    assert.equal(existsSync(join(work, 'demo/docs/SPEC.md')), true);
    assert.equal(existsSync(join(work, 'demo/.workbuddy/skills/superpowers/SKILL.md')), true);
  });

  it('FR-10 | package.json bin 字段注册 sdd 别名', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.bin.sdd, './bin/scaffold.mjs');
    assert.equal(pkg.bin['sdd-scaffold'], undefined);
  });
});
