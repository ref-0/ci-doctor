/**
 * "Experimental", beside a page's title: what the page shows may change as the scoring and the
 * data behind it do. A pill in purple, a step round from the site's blue, in the labels' mono.
 */
export function ExperimentalBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-(--badge)/12 px-2 py-0.5 font-mono text-label text-(--badge) uppercase inset-ring inset-ring-(--badge)/25 [--badge:light-dark(var(--purple-600),var(--purple-400))]">
      Experimental
    </span>
  );
}
