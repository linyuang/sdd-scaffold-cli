// TDD 循环 6：当前目录默认语义（FR-11）
// @spec FR-11
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';

const CLI = resolve('bin/scaffold.mjs');
const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-cwd-'));
  dirs.push(root);
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});
function run(cwd, args) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });
}

describe('TDD 循环 6 [FR-11] 当前目录默认语义', () => {
  it('FR-11 | create my-app 在当前目录下创建子目录且名称缺省推导为 my-app', () => {
    const cwd = tempRoot();
    const result = run(cwd, ['create', 'my-app']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(cwd, 'my-app/docs/SPEC.md')), true);
    assert.equal(existsSync(join(cwd, 'docs/SPEC.md')), false);
    assert.match(readFileSync(join(cwd, 'my-app/README.md'), 'utf8'), /my-app/);
  });

  it('FR-11 | create 无参与 create . 均在当前目录就地生成', () => {
    for (const args of [['create'], ['create', '.']]) {
      const cwd = tempRoot();
      const result = run(cwd, args);
      assert.equal(result.status, 0, `${args.join(' ')}: ${result.stderr}`);
      assert.equal(existsSync(join(cwd, 'AGENTS.md')), true);
      assert.equal(existsSync(join(cwd, 'docs/SPEC.md')), true);
    }
  });

  it('FR-11 | init 在当前目录就地生成，不要求 --dir', () => {
    const cwd = tempRoot();
    const result = run(cwd, ['init']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(cwd, 'docs/TRACEABILITY.md')), true);
  });

  it('FR-11 | --dir 与位置参数互斥，避免目标目录歧义', () => {
    const cwd = tempRoot();
    const result = run(cwd, ['create', 'my-app', '--dir', 'other']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /互斥/);
  });

  it('FR-11 | 当前目录含大写或中文时自动清洗推导项目名', () => {
    const cwd = tempRoot();
    const mixed = join(cwd, 'My Project 中文');
    mkdirSync(mixed);
    const result = run(mixed, ['init']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(mixed, 'AGENTS.md')), true);
    assert.match(readFileSync(join(mixed, 'README.md'), 'utf8'), /my-project/);
  });

  it('FR-11 | --help 说明当前目录默认语义', () => {
    const cwd = tempRoot();
    const result = run(cwd, ['--help']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /当前目录/);
    assert.match(result.stdout, /create \[name\]/);
  });
});
