// TDD 循环 9：随仓库分发配套 Skill 与一键同步（FR-12 / DEC-06）
// @spec FR-12
// @decision DEC-06
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { syncSkill } from '../src/skill.mjs';

const ROOT = resolve('.');
const SKILL_DIR = join(ROOT, '.workbuddy/skills/sdd-tdd-scaffold');
const CLI_COPY_DIR = join(SKILL_DIR, 'scripts/cli');
const RUNTIME_ENTRIES = [
  'bin',
  'src',
  'assets',
  'scripts/check-traceability.mjs',
  'scripts/sync-skill.mjs',
  'package.json',
  'README.md',
];
const tempRoots = [];

function tempRoot() {
  const dir = mkdtempSync(join(tmpdir(), 'sdd-skill-'));
  tempRoots.push(dir);
  return dir;
}

afterEach(() => {
  while (tempRoots.length > 0) rmSync(tempRoots.pop(), { recursive: true, force: true });
});

/** 递归收集相对路径文件清单 */
function listFiles(dir, prefix = '') {
  const result = [];
  for (const name of readdirSync(dir)) {
    const rel = prefix ? `${prefix}/${name}` : name;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) result.push(...listFiles(full, rel));
    else result.push(rel);
  }
  return result;
}

describe('FR-12 / DEC-06 | 随仓库分发配套 Skill 与一致性守护', () => {
  it('FR-12 | 项目内提供完整 Skill 资产与合法 frontmatter', () => {
    const required = [
      'SKILL.md',
      'references/workflow.md',
      'references/cli-usage.md',
      'references/adr-template.md',
      'scripts/cli/bin/scaffold.mjs',
      'scripts/cli/assets/superpowers/SKILL.md',
    ];
    for (const rel of required) {
      assert.equal(existsSync(join(SKILL_DIR, rel)), true, `缺少 Skill 资产：${rel}`);
    }
    // 管理标记只属于同步目标，不得出现在项目内事实源（防止测试副作用污染仓库）
    assert.equal(existsSync(join(SKILL_DIR, '.sdd-skill-managed')), false, '项目内 Skill 事实源不应含管理标记');
    const skillMd = readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8');
    assert.match(skillMd, /^---\r?\nname:\s*sdd-tdd-scaffold\r?\n/);
    assert.match(skillMd, /description:/);
    assert.match(skillMd, /agent_created:\s*true/);
  });

  it('DEC-06 | Skill 内置 CLI 副本与仓库根运行时逐文件一致', () => {
    const rootFiles = [];
    for (const entry of RUNTIME_ENTRIES) {
      const src = join(ROOT, entry);
      assert.equal(existsSync(src), true, `根运行时缺少：${entry}`);
      if (statSync(src).isDirectory()) rootFiles.push(...listFiles(src, entry));
      else rootFiles.push(entry);
    }
    const copyFiles = listFiles(CLI_COPY_DIR);
    assert.deepEqual(copyFiles.sort(), rootFiles.sort(), '内置副本与根运行时文件集合不一致');
    for (const rel of rootFiles) {
      assert.equal(
        readFileSync(join(CLI_COPY_DIR, rel), 'utf8'),
        readFileSync(join(ROOT, rel), 'utf8'),
        `内置副本已漂移：${rel}`,
      );
    }
  });

  it('FR-12 | syncSkill 同步到用户级目录且幂等', () => {
    const home = tempRoot();
    const first = syncSkill({ skillsHome: home, root: ROOT });
    assert.equal(first.ok, true, first.errors.join('; '));
    const target = join(home, 'sdd-tdd-scaffold');
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8'));
    const second = syncSkill({ skillsHome: home, root: ROOT });
    assert.equal(second.ok, true, second.errors.join('; '));
  });

  it('FR-12 | syncSkill --dry-run 不落盘', () => {
    const home = tempRoot();
    const result = syncSkill({ skillsHome: home, root: ROOT, dryRun: true });
    assert.equal(result.ok, true);
    assert.equal(existsSync(join(home, 'sdd-tdd-scaffold')), false);
  });

  it('FR-12 | syncSkill 保护外部同名目录，--force 才覆盖', () => {
    const home = tempRoot();
    const target = join(home, 'sdd-tdd-scaffold');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'SKILL.md'), '# 其他工具的技能\n', 'utf8');
    const blocked = syncSkill({ skillsHome: home, root: ROOT });
    assert.equal(blocked.ok, false);
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), '# 其他工具的技能\n');
    const forced = syncSkill({ skillsHome: home, root: ROOT, force: true });
    assert.equal(forced.ok, true, forced.errors.join('; '));
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8'));
  });

  it('FR-12 | package.json 提供 skill:sync 入口', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['skill:sync'], 'node scripts/sync-skill.mjs');
  });
});
