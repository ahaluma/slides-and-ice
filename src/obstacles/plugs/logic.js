/**
 * The plug automat, without pictures: cards with things on the left, each with a cable and a plug,
 * cards with digits on the right, each with a socket, and the door. The child plugs each cable into
 * the digit that says how many.
 *
 * - Right: the plug stays and a lamp lights up. When every cable is plugged in, the door opens.
 * - Not right: a spark, the plug jumps back. It counts as a mistake, and the plugs rest for a
 *   moment (`REST_MS`), so trying one socket after another does not win.
 * - A socket that already has a plug takes no second one: the plug goes back, no mistake.
 *
 * state: { answer, links: [right index or null for each left card], mistakes, tried: [[i, j]], open }
 * The task type (src/tasks/plug-numeral) makes the params.
 */
export const REST_MS = 1500;

export function createPlugs({ left, answer }) {
  return { answer: answer.slice(), links: left.map(() => null), mistakes: 0, tried: [], open: false };
}

/** Is the socket of right card `j` free? */
export const free = (plugs, j) => !plugs.links.includes(j);

/**
 * The plug of left card `i` goes into the socket of right card `j`. Returns { result: 'in', open }
 * or { result: 'wrong' } or { result: 'taken' } (that socket has a plug, no mistake), or null.
 */
export function plugIn(plugs, i, j) {
  if (plugs.open || plugs.links[i] !== null || plugs.links[i] === undefined) return null;
  if (!free(plugs, j)) return { result: 'taken' };
  if (plugs.answer[i] !== j) {
    plugs.mistakes += 1;
    plugs.tried.push([i, j]);
    return { result: 'wrong' };
  }
  plugs.links[i] = j;
  plugs.open = plugs.links.every((l) => l !== null);
  return { result: 'in', open: plugs.open };
}

/** The first left card whose cable is not plugged in yet, or -1. */
export const nextPlug = (plugs) => plugs.links.findIndex((l) => l === null);
