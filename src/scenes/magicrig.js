import { sfx } from '../core/sfx.js';
import { Z } from './CloseUp.js';

/**
 * What every close-up with a magic machine (machines/magic) shows the same way, whatever its
 * pieces are (pictures of stones or blocks, or buttons the scene builds itself): a piece goes into
 * the funnel, the machine shakes and sparkles, and the changed piece comes out of the mouth.
 *
 * A piece that has been through the machine already comes out as it went in (machines/magic
 * `feed`, `again`): then the machine only shakes, without stars, and says "boing".
 */

/** Little stars fly up from the machine's tools. */
export function sparkle(scene, lay) {
  for (const part of lay.parts)
    for (let i = 0; i < 6; i++) {
      const star = scene.add.star(part.tool.x, part.tool.y, 4, 4, 10, 0xfff6b0).setDepth(Z.sign);
      const a = (i / 6) * Math.PI * 2;
      scene.tweens.add({
        targets: star,
        x: part.tool.x + Math.cos(a) * 70,
        y: part.tool.y + Math.sin(a) * 50 - 30,
        alpha: 0,
        angle: 180,
        duration: 700,
        ease: 'Quad.easeOut',
        onComplete: () => star.destroy(),
      });
    }
}

/**
 * A director step: `piece` goes through the machine. `inside()` runs while the piece is in the
 * machine and changes it (returns { again } when the machine did not change it); `at()` says where
 * it goes when it comes out; `scale` is its full scale, `tester` whether it is the test piece,
 * which shows itself a moment and then goes home with `home()` (a promise).
 */
export function machineRun(
  scene,
  piece,
  { lay, machineImg, inside, at, scale, small = scale * 0.5, tester = false, home = null },
) {
  return {
    name: 'magic machine',
    limit: 12000,
    run: () =>
      new Promise((resolve) => {
        scene.clearSigns();
        piece.setDepth(Z.machine - 1);
        scene.tweens.chain({
          targets: piece,
          tweens: [
            { x: lay.funnel.x, y: lay.funnel.top - 20, duration: 260, ease: 'Sine.easeInOut' },
            { y: lay.funnel.bottom + 10, scale: scale * 0.3, alpha: 0, duration: 220, ease: 'Quad.easeIn' },
          ],
          onComplete: () => {
            const { again = false } = inside() ?? {};
            if (again) sfx.boing();
            else {
              sfx.magic();
              sparkle(scene, lay);
            }
            scene.tweens.add({ targets: machineImg, x: '+=5', duration: 55, yoyo: true, repeat: again ? 3 : 7 });
            scene.time.delayedCall(again ? 500 : 820, () => {
              piece
                .setPosition(lay.mouth.x + 10, lay.mouth.y)
                .setAlpha(1)
                .setScale(small);
              const to = at();
              scene.tweens.add({
                targets: piece,
                x: to.x,
                y: to.y,
                scale,
                duration: 360,
                ease: 'Back.easeOut',
                onComplete: () => {
                  piece.setDepth(Z.ball);
                  sfx.pop();
                  if (!tester) return resolve();
                  scene.time.delayedCall(1200, () => {
                    piece.setDepth(Z.drag);
                    home().then(resolve);
                  });
                },
              });
            });
          },
        });
      }),
  };
}
