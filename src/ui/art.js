/**
 * Animal heads for profile pictures, from Kenney's Animal Pack (CC0, see ASSETS.md). They are
 * bundled with the game (Vite gives every file a hashed URL), so the pages work offline.
 *
 * Keys are "<pack>/<name>", for example "animal-pack/panda".
 */
const files = import.meta.glob('../assets/kenney/*/*.png', { eager: true, query: '?url', import: 'default' });

export const ART = Object.fromEntries(
  Object.entries(files).map(([path, url]) => {
    const [pack, file] = path.split('/').slice(-2);
    return [`${pack}/${file.replace(/\.png$/, '')}`, url];
  }),
);
