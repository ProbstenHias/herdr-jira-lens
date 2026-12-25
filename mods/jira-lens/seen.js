// Which tickets a chat remembers. `now` are the keys on its screen, `before` the ones remembered so
// far. New ones go in front, the rest keep their place, and past `max` those off screen go first.
export function mergeSeen(before, now, max = 6) {
  const keep = new Set([...new Set([...now, ...before])].slice(0, max));
  return [...new Set([...now.filter((k) => !before.includes(k)), ...before])].filter((k) => keep.has(k));
}
