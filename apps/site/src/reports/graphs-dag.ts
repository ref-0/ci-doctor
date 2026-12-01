/** A link from one box to one that needs it, kept where another path implies it if `keep`. */
export interface DagEdge {
  readonly from: string;
  readonly to: string;
  readonly keep?: boolean;
}

/** Each box's layer by the longest chain of links above it, a cycle's way back counting none. */
export const longestPaths = (ids: ReadonlyArray<string>, edges: ReadonlyArray<DagEdge>) => {
  const above = new Map<string, Array<string>>();
  const layer = new Map<string, number>();
  const visiting = new Set<string>();

  for (const edge of edges) above.set(edge.to, [...(above.get(edge.to) ?? []), edge.from]);

  const visit = (id: string): number => {
    const known = layer.get(id);
    if (known !== undefined) return known;

    if (visiting.has(id)) return -1;

    visiting.add(id);
    const at = Math.max(-1, ...(above.get(id) ?? []).map(visit)) + 1;
    visiting.delete(id);
    layer.set(id, at);

    return at;
  };

  for (const id of ids) visit(id);

  return layer;
};

/**
 * The links no other path implies: a link from a box to one it also reaches another way is left
 * out, unless it's kept. Links in `edges` all point down, so there's no cycle to walk round.
 */
export const reduced = <Edge extends DagEdge>(edges: ReadonlyArray<Edge>) => {
  const below = new Map<string, Array<string>>();

  for (const edge of edges) below.set(edge.from, [...(below.get(edge.from) ?? []), edge.to]);

  const reachesAnotherWay = (from: string, to: string) => {
    const seen = new Set<string>();
    const stack = (below.get(from) ?? []).filter((next) => next !== to);

    while (stack.length > 0) {
      const id = stack.pop() ?? '';
      if (id === to) return true;

      if (seen.has(id)) continue;

      seen.add(id);
      stack.push(...(below.get(id) ?? []));
    }

    return false;
  };

  return edges.filter((edge) => edge.keep === true || !reachesAnotherWay(edge.from, edge.to));
};
