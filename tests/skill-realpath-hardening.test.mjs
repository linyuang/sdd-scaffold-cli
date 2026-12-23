// TDD 循环 12：三段式评审加固 — realpath 重叠检测与悬空软链（FR-12 / DEC-06）
// @spec FR-12
// @decision DEC-06
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { syncSkill } from '../src/skill.mjs';

const ROOT = resolve('.');
const SOURCE = join(ROOT, '.workbuddy/skills/sdd-tdd-scaffold');
const tempRoots = [];

function tempRoot() {
  const dir = mkdtempSync(join(tmpdir(), 'sdd-skill-real-'));
  tempRoots.push(dir);
  return dir;
}

afterEach(() => {
  while (tempRoots.length > 0) rmSync(tempRoots.pop(), { recursive: true, force: true });
});

describe('FR-12 / DEC-06 | realpath 重叠检测与软链边界', () => {
  it('FR-12 | SKILL_HOME 经符号链接别名指向项目内 skills 目录时拒绝同步', () => {
    const home = tempRoot();
    const alias = join(home, 'skills-alias');
    symlinkSync(join(ROOT, '.workbuddy/skills'), alias, 'junction');
    const before = readFileSync(join(SOURCE, 'SKILL.md'), 'utf8');
    // 先以 dry-run 断言，避免旧实现在 RED 阶段写穿事实源
    assert.equal(syncSkill({ skillsHome: alias, root: ROOT, force: true, dryRun: true }).ok, false);
    const result = syncSkill({ skillsHome: alias, root: ROOT, force: true });
    assert.equal(result.ok, false, 'realpath 解析后与事实源重叠必须拒绝');
    assert.equal(readFileSync(join(SOURCE, 'SKILL.md'), 'utf8'), before);
  });

  it('FR-12 | 目标内含符号链接文件或目录时拒绝同步', () => {
    const home = tempRoot();
    const outside = tempRoot();
    writeFileSync(join(outside, 'keep.txt'), '不要删除\n', 'utf8');
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    const target = join(home, 'sdd-tdd-scaffold');
    // Windows 创建文件软链通常需要管理员权限，改用目录 junction 验证同等越界防护
    if (process.platform === 'win32') {
      symlinkSync(outside, join(target, 'linked-dir'), 'junction');
    } else {
      symlinkSync(join(outside, 'keep.txt'), join(target, 'linked.txt'), 'file');
    }
    const result = syncSkill({ skillsHome: home, root: ROOT, force: true });
    assert.equal(result.ok, false);
    assert.equal(readFileSync(join(outside, 'keep.txt'), 'utf8'), '不要删除\n');
  });

  it('FR-12 | 悬空软链目标返回错误而非未捕获异常', () => {
    const home = tempRoot();
    mkdirSync(join(home, 'sdd-tdd-scaffold'), { recursive: true });
    symlinkSync(join(home, 'not-exists'), join(home, 'sdd-tdd-scaffold/dangling'), 'junction');
    const result = syncSkill({ skillsHome: home, root: ROOT, force: true });
    assert.equal(result.ok, false);
    assert.equal(result.errors.length > 0, true);
  });

  it('FR-12 | 清理陈旧文件后不残留空目录', () => {
    const home = tempRoot();
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    const target = join(home, 'sdd-tdd-scaffold');
    mkdirSync(join(target, 'obsolete/nested'), { recursive: true });
    writeFileSync(join(target, 'obsolete/nested/old.txt'), '旧文件\n', 'utf8');
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    assert.equal(existsSync(join(target, 'obsolete')), false);
  });
});
