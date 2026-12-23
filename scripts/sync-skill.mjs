/**
 * `npm run skill:sync` 入口：把项目内配套 Skill 同步到 WorkBuddy 用户级技能目录。
 *
 * @spec FR-12
 * @decision DEC-06
 * @guard tests/skill-bundle.test.mjs
 */
import { main } from '../src/skill.mjs';

process.exitCode = main();
