import { describe, expect, it } from 'vite-plus/test';

import { skills } from '../skills';
import { planOrder, slotOrder, upgrades } from './upgrades';

describe('the upgrades', () => {
  it('has one for every skill but the hub, ci-doctor, which works its console', () => {
    const named = skills.map((skill) => skill.name).filter((name) => name !== 'ci-doctor');

    expect(Object.keys(upgrades).toSorted()).toEqual(named.toSorted());
  });

  it('gives each upgrade its own socket along the belt and its own place in the plan', () => {
    const count = Object.keys(upgrades).length;
    const each = Array.from({ length: count }, (_, index) => index);

    expect(slotOrder.map((skill) => upgrades[skill].socket)).toEqual(each);
    expect(planOrder.map((skill) => upgrades[skill].plan)).toEqual(each);
  });
});
