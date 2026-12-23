// TDD 循环 11：三段式评审加固 — 软链越界与标记指纹精确匹配（FR-12 / DEC-06 / DEC-01）
// @spec FR-12
// @decision DEC-06
// @decision DEC-01
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { normalizeSkillPath, syncSkill } from '../src/skill.mjs';

const ROOT = resolve('.');
const SOURCE = join(ROOT, '.workbuddy/skills/sdd-tdd-scaffold');
const tempRoots = [];

function tempRoot() {
  const dir = mkdtempSync(join(tmpdir(), 'sdd-skill-link-'));
  tempRoots.push(dir);
  return dir;
}

afterEach(() => {
  while (tempRoots.length > 0) rmSync(tempRoots.pop(), { recursive: true, force: true });
});

describe('FR-12 / DEC-06 | 软链越界防护与标记指纹加固', () => {
  it('FR-12 | 目标内含符号链接时拒绝同步，不越界删除外部文件', () => {
    const home = tempRoot();
    const outside = tempRoot();
    writeFileSync(join(outside, 'keep.txt'), '外部重要文件\n', 'utf8');
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    const target = join(home, 'sdd-tdd-scaffold');
    symlinkSync(outside, join(target, 'external-link'), 'junction');
    const result = syncSkill({ skillsHome: home, root: ROOT, force: true });
    assert.equal(result.ok, false, '含符号链接的目标必须拒绝同步');
    assert.equal(readFileSync(join(outside, 'keep.txt'), 'utf8'), '外部重要文件\n');
  });

  it('DEC-06 | 兄弟目录复制的标记不能绕过冲突保护', () => {
    const home = tempRoot();
    const target = join(home, 'sdd-tdd-scaffold');
    mkdirSync(target, { recursive: true });
    const sibling = normalizeSkillPath(`${target}-backup`);
    writeFileSync(join(target, '.sdd-skill-managed'), `sdd-tdd-scaffold managed by sdd-scaffold-cli @ ${sibling}\n`, 'utf8');
    writeFileSync(join(target, 'SKILL.md'), '# 外部技能\n', 'utf8');
    const result = syncSkill({ skillsHome: home, root: ROOT });
    assert.equal(result.ok, false, '兄弟目录指纹不得通过精确校验');
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), '# 外部技能\n');
  });

  it('FR-12 | 事实源重叠拒绝在非 dryRun 下同样生效', () => {
    const before = readFileSync(join(SOURCE, 'SKILL.md'), 'utf8');
    const result = syncSkill({ skillsHome: join(ROOT, '.workbuddy/skills'), root: ROOT, force: true });
    assert.equal(result.ok, false);
    assert.equal(readFileSync(join(SOURCE, 'SKILL.md'), 'utf8'), before);
  });

  it('FR-12 | 幂等同步清理陈旧文件并恢复被篡改内容', () => {
    const home = tempRoot();
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    const target = join(home, 'sdd-tdd-scaffold');
    writeFileSync(join(target, 'stale.txt'), '旧文件\n', 'utf8');
    writeFileSync(join(target, 'SKILL.md'), '# 被篡改\n', 'utf8');
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    assert.equal(existsSync(join(target, 'stale.txt')), false);
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), readFileSync(join(SOURCE, 'SKILL.md'), 'utf8'));
  });

  it('DEC-01 | src/skill.mjs 与 scripts/sync-skill.mjs 零第三方依赖', () => {
    for (const rel of ['src/skill.mjs', 'scripts/sync-skill.mjs']) {
      const src = readFileSync(join(ROOT, rel), 'utf8');
      for (const [, spec] of src.matchAll(/(?:from\s+|import\s*\(|import\s+)['"]([^'"]+)['"]/g)) {
        assert.ok(spec.startsWith('node:') || spec.startsWith('.'), `${rel} 禁止第三方依赖：${spec}`);
      }
    }
  });
});
