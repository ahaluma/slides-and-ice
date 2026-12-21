import { animalSvg, animalPictureUrl, BODY_COLORS } from '../ui/avatars.js';

export const FACE = 'child-face';
export const FRIEND_FACE = 'friend-face';

/**
 * The child's own figure wears their profile picture (an animal or a photo) as its head.
 * Returns a PNG data URL of the round head, made once per game start, or null where the browser
 * does not let the canvas be read.
 */
export function faceDataUrl(avatar, size = 192) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const pic = avatar?.type === 'animal' ? animalPictureUrl(avatar.id) : null;
    const done = () => {
      const r = size / 2 - 7;
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#bfeaff';
      ctx.fillRect(0, 0, size, size);
      if (img.complete && img.naturalWidth) {
        if (pic) {
          // A picture head: keep its shape, centred in the circle.
          const h = size * 0.86;
          const w = (h * img.naturalWidth) / img.naturalHeight;
          ctx.drawImage(img, (size - w) / 2, size * 0.1, w, h);
        } else ctx.drawImage(img, 0, 0, size, size);
      }
      ctx.restore();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onload = done;
    img.onerror = done;
    if (avatar?.type === 'photo' && typeof avatar.data === 'string' && avatar.data.startsWith('data:image/'))
      img.src = avatar.data;
    else if (pic) img.src = pic;
    else
      img.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(animalSvg(avatar?.id ?? 'fox').replace('<svg ', `<svg width="${size}" height="${size}" `));
  });
}

/** Shirt colour of the child's figure, matching the animal. */
export function shirtColor(avatar) {
  return avatar?.type === 'animal' ? (BODY_COLORS[avatar.id] ?? 0xffcf40) : 0xffcf40;
}
