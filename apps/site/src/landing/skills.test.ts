import { describe, expect, it } from 'vite-plus/test';

import { skills } from './skills';

describe('skills', () => {
  it('links each skill to its SKILL.md on main', () => {
    for (const { name: id, page } of skills) {
      expect(page).toBe(`https://github.com/ref-0/ci-doctor/blob/main/skills/${id}/SKILL.md`);
    }
  });
});
