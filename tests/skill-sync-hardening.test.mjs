// TDD 循环 10：三段式评审加固（FR-12 / DEC-06 / DEC-01）
// @spec FR-12
// @decision DEC-06
// @decision DEC-01
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { defaultSkillsHome, normalizeSkillPath, syncSkill } from '../src/skill.mjs';

const ROOT = resolve('.');
const SOURCE = join(ROOT, '.workbuddy/skills/sdd-tdd-scaffold');
const tempRoots = [];

function tempRoot() {
  const dir = mkdtempSync(join(tmpdir(), 'sdd-skill-harden-'));
  tempRoots.push(dir);
  return dir;
}

afterEach(() => {
  while (tempRoots.length > 0) rmSync(tempRoots.pop(), { recursive: true, force: true });
});

describe('FR-12 / DEC-06 | Skill 同步安全加固', () => {
  it('FR-12 | SKILL_HOME 指向项目内事实源时拒绝同步，即使 --force 也不自毁', () => {
    const before = readFileSync(join(SOURCE, 'SKILL.md'), 'utf8');
    const skillsHome = join(ROOT, '.workbuddy/skills');
    for (const force of [false, true]) {
      const result = syncSkill({ skillsHome, root: ROOT, force, dryRun: true });
      assert.equal(result.ok, false, '目标与事实源重叠时必须拒绝');
    }
    assert.equal(readFileSync(join(SOURCE, 'SKILL.md'), 'utf8'), before);
  });

  it('FR-12 | SKILL_HOME 为空字符串时回退默认用户目录', () => {
    assert.equal(defaultSkillsHome({ SKILL_HOME: '' }), join(homedir(), '.workbuddy/skills'));
    assert.equal(defaultSkillsHome({ SKILL_HOME: '   ' }), join(homedir(), '.workbuddy/skills'));
    assert.equal(defaultSkillsHome({}), join(homedir(), '.workbuddy/skills'));
  });

  it('DEC-06 | 伪造管理标记不得绕过外部目录冲突保护', () => {
    const home = tempRoot();
    const target = join(home, 'sdd-tdd-scaffold');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, '.sdd-skill-managed'), 'forged\n', 'utf8');
    writeFileSync(join(target, 'SKILL.md'), '# 外部技能\n', 'utf8');
    const result = syncSkill({ skillsHome: home, root: ROOT });
    assert.equal(result.ok, false, '伪造标记不能获得覆盖权限');
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), '# 外部技能\n');
  });

  it('FR-12 | 内置 CLI 副本独立运行可定位自身 Skill 根', () => {
    const sandbox = tempRoot();
    const skillCopy = join(sandbox, 'sdd-tdd-scaffold');
    const cliCopy = join(skillCopy, 'scripts/cli');
    mkdirSync(cliCopy, { recursive: true });
    writeFileSync(join(skillCopy, 'SKILL.md'), '---\nname: sdd-tdd-scaffold\n---\n', 'utf8');
    const home = tempRoot();
    const result = syncSkill({ skillsHome: home, root: cliCopy });
    assert.equal(result.ok, true, result.errors.join('; '));
    assert.equal(
      readFileSync(join(home, 'sdd-tdd-scaffold/SKILL.md'), 'utf8'),
      readFileSync(join(skillCopy, 'SKILL.md'), 'utf8'),
    );
  });

  it('FR-12 | 幂等同步不产生多余文件且内容一致', () => {
    const home = tempRoot();
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    const target = join(home, 'sdd-tdd-scaffold');
    const filesBefore = readFileSync(join(target, 'SKILL.md'), 'utf8');
    assert.equal(syncSkill({ skillsHome: home, root: ROOT }).ok, true);
    assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), filesBefore);
    assert.equal(existsSync(join(target, 'SKILL.md')), true);
    assert.equal(existsSync(join(target, '.sdd-skill-managed')), true);
  });

  it('DEC-06 | Git Bash 风格路径与 Windows 路径归一化一致', () => {
    assert.equal(normalizeSkillPath('/c/Users/demo'), normalizeSkillPath('C:\\Users\\demo\\'));
    if (process.platform === 'win32' && /^[a-zA-Z]:/.test(ROOT)) {
      const drive = ROOT[0].toLowerCase();
      const gitBashHome = `/${drive}${ROOT.slice(2).replace(/\\/g, '/')}/.workbuddy/skills`;
      assert.equal(syncSkill({ skillsHome: gitBashHome, root: ROOT, force: true, dryRun: true }).ok, false);
    }
  });

  it('DEC-01 | src/skill.mjs 零第三方依赖', () => {
    const src = readFileSync(join(ROOT, 'src/skill.mjs'), 'utf8');
    for (const [, spec] of src.matchAll(/(?:from\s+|import\s*\(|import\s+)['"]([^'"]+)['"]/g)) {
      assert.ok(spec.startsWith('node:') || spec.startsWith('.'), `禁止第三方依赖：${spec}`);
    }
  });
});
