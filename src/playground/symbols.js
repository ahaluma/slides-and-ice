import colors from '../data/colors.json';

/**
 * The pictures of the playground's games: geometric shapes and digits, nothing else. A symbol is
 * { id, shape, color } or { id, digit, color }; two symbols are the same when their ids are.
 * Colours come from the validated set of src/data/colors.json, so they stay apart for a child who
 * sees colours differently too (docs/ux-guide.md, colours); the shape always differs as well,
 * except at the hardest level of "find the pair", where the same shape in another colour is the
 * trap on purpose.
 */
export const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond', 'hexagon', 'cross'];
export const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const COLORS = colors.sets.basic.map((name) => colors.colors[name]);

/** Each shape and each digit has one colour of its own (used where colour is not what counts). */
export const shapeOf = (shape, color = COLORS[SHAPES.indexOf(shape) % COLORS.length]) => ({
  id: `${shape}-${color}`,
  shape,
  color,
});
export const digitOf = (digit) => ({ id: `digit-${digit}`, digit, color: COLORS[(digit - 1) % COLORS.length] });

/** Every shape in its own colour. */
export const plainShapes = () => SHAPES.map((s) => shapeOf(s));
/** Every shape in every colour. */
export const colouredShapes = () => SHAPES.flatMap((s) => COLORS.map((c) => shapeOf(s, c)));
export const digits = () => DIGITS.map(digitOf);
