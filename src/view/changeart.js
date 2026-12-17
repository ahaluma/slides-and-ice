import { svg } from './svg.js';
import { AT, BALL, ROD } from '../obstacles/change/layout.js';

/**
 * The pictures of the change automat, as SVG in the drawn style of the other automats: the
 * machine (silver grey, so it is told apart from the coloured automats), the five-rod and the
 * shelf. Sizes are in stage pixels (see obstacles/change/layout.js). The balls are the red balls
 * of the ball automat, the button is its green button.
 */
const EDGE = '#5d6f79';

/** The machine: its body is AT.machine, the picture starts 10 px left and above it. */
function machine() {
  const m = AT.machine;
  const W = m.width + 20;
  const H = m.height + 30;
  const rel = (r) => ({ x: r.x - m.x + 10, y: r.y - m.y + 10 });
  const d = rel(AT.display);
  const t = rel(AT.tray);
  const s = rel({ x: AT.slot.x - AT.slot.width / 2, y: AT.slot.y - 11 });
  return svg(
    W,
    H,
    `<defs><linearGradient id="cm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3f6"/><stop offset="1" stop-color="#9fb0ba"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${m.width}" height="${m.height}" rx="34" fill="url(#cm)" stroke="${EDGE}" stroke-width="7"/>` +
      `<rect x="24" y="26" width="22" height="${m.height - 40}" rx="11" fill="#fff" opacity=".35"/>` +
      `<rect x="40" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/><rect x="${m.width - 76}" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/>` +
      // the display
      `<rect x="${d.x}" y="${d.y}" width="${AT.display.width}" height="${AT.display.height}" rx="16" fill="#12343b"/><rect x="${d.x + 8}" y="${d.y + 8}" width="${AT.display.width - 16}" height="${AT.display.height - 16}" rx="11" fill="#fffbe8"/>` +
      // the slot
      `<rect x="${s.x}" y="${s.y}" width="${AT.slot.width}" height="22" rx="11" fill="#12343b"/>` +
      // the glass ten-frame
      `<rect x="${t.x - 8}" y="${t.y - 8}" width="${AT.tray.width + 16}" height="${AT.tray.height + 16}" rx="20" fill="#0f2c33"/><rect x="${t.x}" y="${t.y}" width="${AT.tray.width}" height="${AT.tray.height}" rx="14" fill="#e9fbff"/>` +
      `<rect x="${t.x + 10}" y="${t.y + AT.tray.height / 2 - 2}" width="${AT.tray.width - 20}" height="4" rx="2" fill="#9db8c0"/>`,
  );
}

/** A five-rod: five red balls in a wooden holder, ROD in size. */
function rod() {
  let s = `<rect x="2" y="2" width="${ROD.width - 4}" height="${ROD.height - 4}" rx="${ROD.height / 2 - 2}" fill="#c98a2b" stroke="#8a5a14" stroke-width="4"/>`;
  for (let k = 0; k < 5; k++) {
    const cx = 6 + BALL.step * (k + 0.5);
    const cy = ROD.height / 2;
    s += `<circle cx="${cx}" cy="${cy}" r="${BALL.r}" fill="url(#ball)"/><circle cx="${cx - BALL.r * 0.3}" cy="${cy - BALL.r * 0.35}" r="${BALL.r * 0.26}" fill="#fff" opacity=".8"/>`;
  }
  return svg(ROD.width, ROD.height, s);
}

/** The high shelf with two boards, its posts down to the ground. */
function shelf() {
  const sh = AT.shelf;
  const w = sh.width + 20;
  const h = 645 - sh.boards[0] + 6;
  const b2 = sh.boards[1] - sh.boards[0] + 4;
  return svg(
    w,
    h,
    `<rect x="14" y="14" width="18" height="${h - 14}" rx="6" fill="#9a6a36"/><rect x="${w - 32}" y="14" width="18" height="${h - 14}" rx="6" fill="#9a6a36"/>` +
      `<rect x="2" y="4" width="${w - 4}" height="22" rx="11" fill="url(#wood)" stroke="#8a5a2f" stroke-width="4"/>` +
      `<rect x="2" y="${b2}" width="${w - 4}" height="22" rx="11" fill="url(#wood)" stroke="#8a5a2f" stroke-width="4"/>`,
  );
}

/** A dot of the display. */
const dot = () => svg(24, 24, `<circle cx="12" cy="12" r="11" fill="#ef3b2f"/>`);

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function changeTextures() {
  return { 'change-machine': machine(), 'change-rod': rod(), 'change-shelf': shelf(), 'change-dot': dot() };
}
