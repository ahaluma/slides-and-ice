/**
 * Pictures written as SVG and turned into textures once. SVG gives the soft colour runs of the
 * drawn style, and a texture costs a phone nothing to paint again every frame.
 */

/** Colour runs that several pictures share. Put `${DEFS}` inside the <svg>. */
export const DEFS = `<defs>
<linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d99a5b"/><stop offset="1" stop-color="#b9783f"/></linearGradient>
<radialGradient id="ball" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb3a6"/><stop offset=".55" stop-color="#ef3b2f"/><stop offset="1" stop-color="#ad1f1a"/></radialGradient>
<linearGradient id="mach" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fb2f7"/><stop offset="1" stop-color="#2c6fd1"/></linearGradient>
<linearGradient id="doorfill" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8f5e"/><stop offset="1" stop-color="#ef5a3a"/></linearGradient>
<radialGradient id="btn" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#8be28f"/><stop offset="1" stop-color="#2fa84a"/></radialGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#9adfee" stop-opacity=".25"/></linearGradient>
<radialGradient id="lamp" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffbd0"/><stop offset="1" stop-color="#ffc21a"/></radialGradient>
</defs>`;

export function svg(width, height, body, viewBox = `0 0 ${width} ${height}`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${DEFS}${body}</svg>`;
}

/**
 * Makes textures from SVG pictures: `pictures` is { key: svg text }. Keys that exist are kept.
 * `scale` draws them finer than their size, so they stay sharp on big screens. Resolves when
 * all are ready; a picture the browser cannot draw is left out and reported.
 */
export function makeTextures(textures, pictures, scale = 2) {
  return Promise.all(
    Object.entries(pictures)
      .filter(([key]) => !textures.exists(key))
      .map(
        ([key, text]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              if (!textures.exists(key)) {
                const canvas = document.createElement('canvas');
                canvas.width = Math.ceil(img.width * scale);
                canvas.height = Math.ceil(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                textures.addCanvas(key, canvas);
              }
              resolve();
            };
            img.onerror = () => {
              console.warn('[slides&ice]', new Error(`Picture ${key} could not be drawn`));
              resolve();
            };
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
          }),
      ),
  );
}

/** How much finer than their size the pictures of `makeTextures` are drawn. */
export const FINE = 2;
