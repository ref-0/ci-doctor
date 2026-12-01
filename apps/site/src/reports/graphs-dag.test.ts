import { describe, expect, it } from 'vite-plus/test';

import { longestPaths, reduced } from './graphs-dag';

describe('longestPaths', () => {
  it('puts each box a layer under the longest chain of what it needs, through a cycle too', () => {
    const layers = longestPaths(
      ['a', 'b', 'c', 'd'],
      [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'a', to: 'c' },
        { from: 'c', to: 'd' },
        { from: 'd', to: 'c' },
      ],
    );

    expect(['a', 'b', 'c'].map((id) => layers.get(id))).toEqual([0, 1, 2]);
  });
});

describe('reduced', () => {
  it('drops a link another path implies, unless it’s kept', () => {
    const edges = [
      { from: 'setup', to: 'build' },
      { from: 'build', to: 'test' },
      { from: 'setup', to: 'test' },
    ];

    expect(reduced(edges)).toHaveLength(2);
    expect(reduced([...edges.slice(0, 2), { from: 'setup', to: 'test', keep: true }])).toHaveLength(
      3,
    );
  });
});
