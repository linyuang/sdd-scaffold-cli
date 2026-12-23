// TDD 循环 8：三段式评审加固（FR-10 / DEC-05 / DEC-01）
// @spec FR-10
// @decision DEC-05
// @decision DEC-01
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { chooseBinDir, installGlobal, isInPath } from '../src/install.mjs';

const ROOT = resolve('.');
const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-ih-'));
  dirs.push(root);
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe('TDD 循环 8 [FR-10][DEC-05][DEC-01] 安装门禁加固', () => {
  it('FR-10 | SDD_BIN_DIR 环境变量优先于自动探测', () => {
    const root = tempRoot();
    const custom = join(root, 'my-bin');
    mkdirSync(custom);
    const chosen = chooseBinDir({
      binDir: undefined,
      env: { PATH: join(root, 'other'), SDD_BIN_DIR: custom },
      platform: 'linux',
      home: join(root, 'home'),
      spawn: () => ({ status: 1, stdout: '' }),
    });
    assert.equal(chosen.binDir, custom);
    assert.equal(chosen.inPath, false);
  });

  it('FR-10 | Windows 下 .exe/.bat/.com 外部同名命令被识别为冲突', () => {
    const root = tempRoot();
    const binDir = join(root, 'bin');
    mkdirSync(binDir);
    writeFileSync(join(binDir, 'sdd.exe'), 'MZ', 'utf8');
    const opts = {
      sourceDir: ROOT,
      installDir: join(root, 'home/.sdd-scaffold-cli'),
      binDir,
      env: { PATH: binDir, PATHEXT: '.COM;.EXE;.BAT;.CMD' },
      platform: 'win32',
    };
    const blocked = installGlobal(opts);
    assert.equal(blocked.ok, false);
    assert.match(blocked.errors.join('; '), /sdd\.exe/);
    assert.equal(installGlobal({ ...opts, force: true }).ok, true);
  });

  it('DEC-05 | install 源码仅调用 npm prefix -g，不调用环境变量修改命令', () => {
    const src = readFileSync(join(ROOT, 'src/install.mjs'), 'utf8');
    assert.match(src, /spawn\('npm', \['prefix', '-g'\]/);
    // pathHint 仅输出可复制的提示文本，执行代码本身不得改写系统环境变量
    const executable = src.slice(0, src.indexOf('/** 生成 PATH 修复提示'));
    for (const forbidden of ['setx', 'reg add', 'SetEnvironmentVariable', 'process.env.PATH =']) {
      assert.equal(executable.includes(forbidden), false, `禁止直接修改系统环境变量：${forbidden}`);
    }
  });

  it('DEC-01 | 零依赖清单覆盖 src/install.mjs', () => {
    const src = readFileSync(join(ROOT, 'src/install.mjs'), 'utf8');
    const specs = [...src.matchAll(/(?:from\s+|import\s*\(|import\s+)['"]([^'"]+)['"]/g)].map((m) => m[1]);
    assert.equal(specs.length > 0, true);
    assert.equal(specs.every((s) => s.startsWith('node:') || s.startsWith('.')), true);
  });

  it('FR-10 | --dry-run 返回与实装一致的文件路径清单', () => {
    const root = tempRoot();
    const installDir = join(root, 'home/.sdd-scaffold-cli');
    const binDir = join(root, 'bin');
    const opts = { sourceDir: ROOT, installDir, binDir, env: { PATH: binDir }, dryRun: true };
    const dry = installGlobal(opts);
    assert.equal(dry.ok, true);
    assert.equal(dry.copied.includes('bin/scaffold.mjs'), true);
    assert.equal(dry.copied.includes('assets/superpowers/SKILL.md'), true);
    assert.equal(existsSync(installDir), false);
    const real = installGlobal({ ...opts, dryRun: false });
    assert.deepEqual(real.copied.sort(), dry.copied.sort());
  });

  it('FR-10 | PATH 归一化去引号并按平台选择分隔符', () => {
    const quoted = '"C:\\Program Files\\nodejs"';
    assert.equal(isInPath('C:/Program Files/nodejs', { PATH: quoted }, 'win32'), true);
    assert.equal(isInPath('/opt/sdd/bin', { PATH: '"/opt/sdd/bin"' }, 'linux'), true);
  });

  it('FR-10 | APPDATA 缺失时不产生相对候选目录', () => {
    const root = tempRoot();
    const chosen = chooseBinDir({
      env: { PATH: join(root, 'other') },
      platform: 'win32',
      home: join(root, 'home'),
      spawn: () => ({ status: 1, stdout: '' }),
    });
    assert.equal(chosen.binDir.startsWith(root), true);
  });
});
