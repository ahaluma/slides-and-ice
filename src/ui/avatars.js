import { ART } from './art.js';

/** Animal heads from Kenney's Animal Pack (pictures, see ASSETS.md). */
export const PICTURE_ANIMALS = ['panda', 'pig', 'penguin', 'elephant', 'giraffe', 'hippo', 'parrot', 'snake'];

/** URL of an animal's picture, or null for the animals drawn in code. */
export function animalPictureUrl(id) {
  return PICTURE_ANIMALS.includes(id) ? (ART[`animal-pack/${id}`] ?? null) : null;
}

/** Friendly animal faces as inline SVG, used as profile pictures. */
const FACES = {
  sheep: { fur: '#ffffff', face: '#4e4a47', ear: '#4e4a47', inner: '#4e4a47', tuft: true },
  monkey: { fur: '#8d5a3b', face: '#f0c9a5', ear: '#8d5a3b', inner: '#f0c9a5' },
  fox: { fur: '#e67e22', face: '#fff3e0', ear: '#e67e22', inner: '#3e2723', pointy: true },
  rabbit: { fur: '#d9d2c5', face: '#f7f0e8', ear: '#d9d2c5', inner: '#f8bbd0', long: true },
  hedgehog: { fur: '#795548', face: '#d7b98a', ear: '#795548', inner: '#d7b98a', spikes: true },
  bear: { fur: '#a1887f', face: '#d7ccc8', ear: '#a1887f', inner: '#8d6e63' },
  kangaroo: { fur: '#c68642', face: '#f3d9b1', ear: '#c68642', inner: '#f3d9b1', tall: true },
  unicorn: {
    fur: '#ffffff',
    face: '#fde7f3',
    ear: '#ffffff',
    inner: '#f8bbd0',
    pointy: true,
    innerEar: true,
    horn: true,
  },
  cat: {
    fur: '#ffa726',
    face: '#fff3e0',
    ear: '#ffa726',
    inner: '#f8bbd0',
    pointy: true,
    innerEar: true,
    whiskers: true,
  },
  dog: { fur: '#d7a86e', face: '#fff3e0', ear: '#8d6e63', inner: '#8d6e63', floppy: true },
  lion: { fur: '#ffca28', face: '#fff3c4', ear: '#ffca28', inner: '#e65100', mane: '#e67e22' },
  koala: { fur: '#9e9e9e', face: '#e0e0e0', ear: '#9e9e9e', inner: '#f5f5f5', big: true, bigNose: true },
};

/** Shirt color of the child's character, matching the animal. */
export const BODY_COLORS = {
  sheep: 0x90caf9,
  monkey: 0xffb74d,
  fox: 0x66bb6a,
  rabbit: 0xf48fb1,
  hedgehog: 0x4fc3f7,
  bear: 0xef5350,
  dino: 0xffca28,
  panda: 0x66bb6a,
  pig: 0x4fc3f7,
  penguin: 0xffb74d,
  elephant: 0xf48fb1,
  giraffe: 0x7e57c2,
  hippo: 0xffca28,
  parrot: 0x26a69a,
  snake: 0xff8a65,
  kangaroo: 0x66bb6a,
  unicorn: 0x4fc3f7,
  cat: 0x7e57c2,
  dog: 0x26a69a,
  lion: 0xef5350,
  koala: 0xffca28,
};

export function animalSvg(id, bg = '#b3e5fc') {
  const pic = animalPictureUrl(id);
  if (pic) {
    // The Kenney head (256 x 341, ears on top) fits into the square, a little below the middle.
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/><image href="${pic}" x="17" y="6" width="66" height="88" preserveAspectRatio="xMidYMid meet"/></svg>`;
  }
  if (id === 'dino') return dinoSvg(bg);
  const f = FACES[id] ?? FACES.sheep;
  let ears;
  if (f.long)
    ears = `<ellipse cx="36" cy="22" rx="8" ry="22" fill="${f.ear}"/><ellipse cx="64" cy="22" rx="8" ry="22" fill="${f.ear}"/><ellipse cx="36" cy="24" rx="4" ry="15" fill="${f.inner}"/><ellipse cx="64" cy="24" rx="4" ry="15" fill="${f.inner}"/>`;
  else if (f.tall)
    // Kangaroo: tall ears that lean out a little.
    ears = [
      [30, -18],
      [70, 18],
    ]
      .map(
        ([x, a]) =>
          `<g transform="rotate(${a} ${x} 30)"><ellipse cx="${x}" cy="18" rx="9" ry="20" fill="${f.ear}"/><ellipse cx="${x}" cy="20" rx="4.5" ry="13" fill="${f.inner}"/></g>`,
      )
      .join('');
  else if (f.pointy)
    ears =
      `<path d="M22 40 L30 12 L44 32Z" fill="${f.ear}"/><path d="M78 40 L70 12 L56 32Z" fill="${f.ear}"/>` +
      (f.innerEar
        ? `<path d="M28 34 L31 20 L38 30Z" fill="${f.inner}"/><path d="M72 34 L69 20 L62 30Z" fill="${f.inner}"/>`
        : '');
  else if (f.big)
    // Koala: big fluffy ears.
    ears = `<circle cx="20" cy="36" r="17" fill="${f.ear}"/><circle cx="80" cy="36" r="17" fill="${f.ear}"/><circle cx="21" cy="37" r="9" fill="${f.inner}"/><circle cx="79" cy="37" r="9" fill="${f.inner}"/>`;
  else if (f.floppy) ears = '';
  else
    ears = `<circle cx="24" cy="34" r="11" fill="${f.ear}"/><circle cx="76" cy="34" r="11" fill="${f.ear}"/><circle cx="24" cy="34" r="5" fill="${f.inner}"/><circle cx="76" cy="34" r="5" fill="${f.inner}"/>`;
  // Lion: a round mane behind the head.
  const mane = f.mane
    ? Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return `<circle cx="${(50 + Math.cos(a) * 34).toFixed(1)}" cy="${(56 + Math.sin(a) * 34).toFixed(1)}" r="14" fill="${f.mane}"/>`;
      }).join('')
    : '';
  // Unicorn: a mane of soft rainbow curls on top, and a golden horn.
  const curls = f.horn
    ? [
        [26, 34, '#f48fb1'],
        [34, 24, '#ce93d8'],
        [66, 24, '#81d4fa'],
        [74, 34, '#a5d6a7'],
      ]
        .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/>`)
        .join('')
    : '';
  const horn = f.horn
    ? `<path d="M50 2 L42 30 L58 30Z" fill="#ffd54f"/><path d="M45 20 L54 17 M44 25 L56 22 M47 13 L52 11" stroke="#f9a825" stroke-width="2" stroke-linecap="round"/>`
    : '';
  // Dog: ears that hang down at the sides, over the head.
  const flaps = f.floppy
    ? `<ellipse cx="20" cy="54" rx="10" ry="22" fill="${f.ear}" transform="rotate(14 20 54)"/><ellipse cx="80" cy="54" rx="10" ry="22" fill="${f.ear}" transform="rotate(-14 80 54)"/>`
    : '';
  const whiskers = f.whiskers
    ? `<path d="M30 62 L14 58 M30 67 L14 68 M70 62 L86 58 M70 67 L86 68" stroke="#6d4c41" stroke-width="2" stroke-linecap="round"/>`
    : '';
  const spikes = f.spikes
    ? Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI + (i / 8) * Math.PI;
        const x = 50 + Math.cos(a) * 34;
        const y = 56 + Math.sin(a) * 34;
        const x2 = 50 + Math.cos(a) * 46;
        const y2 = 56 + Math.sin(a) * 46;
        return `<path d="M${x - 5} ${y} L${x2} ${y2} L${x + 5} ${y}Z" fill="#5d4037"/>`;
      }).join('')
    : '';
  const sheep = id === 'sheep';
  const head = sheep
    ? `${[
        [30, 40],
        [50, 32],
        [70, 40],
        [26, 60],
        [74, 60],
        [50, 80],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="#fff"/>`)
        .join('')}<ellipse cx="50" cy="60" rx="20" ry="24" fill="${f.face}"/>`
    : `<circle cx="50" cy="56" r="34" fill="${f.fur}"/><ellipse cx="50" cy="64" rx="22" ry="18" fill="${f.face}"/>`;
  const eyeColor = sheep ? '#fff' : '#222';
  const eyes = sheep
    ? `<circle cx="42" cy="54" r="6" fill="#fff"/><circle cx="58" cy="54" r="6" fill="#fff"/><circle cx="43" cy="55" r="3" fill="#000"/><circle cx="59" cy="55" r="3" fill="#000"/>`
    : `<circle cx="40" cy="50" r="4.5" fill="${eyeColor}"/><circle cx="60" cy="50" r="4.5" fill="${eyeColor}"/>`;
  const mouth = `<path d="M42 70 Q50 77 58 70" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const nose = sheep
    ? ''
    : f.bigNose
      ? `<ellipse cx="50" cy="60" rx="8" ry="9" fill="#37474f"/><path d="M43 73 Q50 78 57 73" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>`
      : f.horn
        ? `<circle cx="45" cy="64" r="1.8" fill="#c2185b"/><circle cx="55" cy="64" r="1.8" fill="#c2185b"/>${mouth}`
        : `<ellipse cx="50" cy="62" rx="5" ry="4" fill="#222"/>${mouth}`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${spikes}${mane}${ears}${curls}${head}${flaps}${horn}${eyes}${nose}${whiskers}<circle cx="33" cy="68" r="4" fill="#f48fb1" opacity=".7"/><circle cx="67" cy="68" r="4" fill="#f48fb1" opacity=".7"/></svg>`;
}

/** A friendly green dino head with a row of spikes, round snout and big eyes. */
function dinoSvg(bg) {
  const spikes = [
    [30, 30],
    [42, 22],
    [56, 20],
    [69, 26],
  ]
    .map(([x, y]) => `<path d="M${x - 7} ${y + 8} L${x} ${y - 8} L${x + 7} ${y + 8}Z" fill="#ff8a65"/>`)
    .join('');
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${spikes}<ellipse cx="50" cy="56" rx="34" ry="32" fill="#66bb6a"/><ellipse cx="50" cy="72" rx="26" ry="16" fill="#a5d6a7"/><circle cx="38" cy="48" r="8" fill="#fff"/><circle cx="62" cy="48" r="8" fill="#fff"/><circle cx="39" cy="49" r="4.5" fill="#222"/><circle cx="61" cy="49" r="4.5" fill="#222"/><circle cx="44" cy="68" r="2.4" fill="#2e7d32"/><circle cx="56" cy="68" r="2.4" fill="#2e7d32"/><path d="M38 76 Q50 84 62 76" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="28" cy="64" r="4" fill="#f48fb1" opacity=".7"/><circle cx="72" cy="64" r="4" fill="#f48fb1" opacity=".7"/></svg>`;
}

/** HTML for a profile picture: a photo or an animal face. */
export function avatarHtml(avatar) {
  if (avatar?.type === 'photo' && typeof avatar.data === 'string' && avatar.data.startsWith('data:image/')) {
    const img = document.createElement('img');
    img.src = avatar.data;
    img.alt = '';
    return img.outerHTML;
  }
  return animalSvg(avatar?.id ?? 'sheep');
}

/** Reads an image file, crops it to a square and shrinks it to 256 px (a small JPEG data URL). */
export function photoFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas
        .getContext('2d')
        .drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not an image'));
    };
    img.src = url;
  });
}
