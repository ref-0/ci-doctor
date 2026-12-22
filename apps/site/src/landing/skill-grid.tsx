import { Card } from '@ref0/ui';
import { cn } from '@ref0/ui/lib';

import type { Skill } from './skills';

interface SkillGridProps {
  readonly skills: ReadonlyArray<Skill>;
}

/**
 * Every skill as a card in a grid, each its mark, name and line, linked to its `SKILL.md` on
 * GitHub: one column on a phone, two from 640 px and three from 768 px, where the first, the hub,
 * is two wide, so fourteen skills fill five rows.
 */
export function SkillGrid({ skills }: SkillGridProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
      {skills.map(({ name, icon: Mark, words, page }, index) => (
        <li key={name} className={cn('flex', index === 0 && 'sm:col-span-2')}>
          <Card
            size="sm"
            render={<a href={page} target="_blank" rel="noreferrer" />}
            className="w-full gap-1.5 px-(--card-spacing) outline-none hover:bg-accent focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
          >
            <span className="flex items-center gap-2 text-h4">
              <Mark aria-hidden="true" className="shrink-0" />
              {name}
            </span>
            <span className="text-body-s text-muted-foreground [text-wrap:pretty]">{words}</span>
          </Card>
        </li>
      ))}
    </ul>
  );
}
