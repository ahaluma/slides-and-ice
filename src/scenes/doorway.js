import { sfx } from '../core/sfx.js';
import { STAGE } from '../obstacles/stage.js';
import { slideKeys } from '../view/slideart.js';
import { Z } from './CloseUp.js';

/**
 * What every automat at a node shares: the meadow with the sandy way up to the door, the door in
 * its frame between two hedges with the lamp and the sign of the slide behind it, and the door
 * that opens when the automat is happy. `at` gives door, lamp and sign (see the obstacle's layout).
 */
export function drawDoorway(scene, at) {
  const g = scene.drawLandscape();
  const far = 2600;
  g.fillGradientStyle(0x86d060, 0x86d060, 0x4ea84b, 0x4ea84b, 1);
  g.fillRect(-far, 540, 2 * far + STAGE.width, 1500);
  // The sandy way the two came on, up to the door.
  g.fillStyle(0xf2d7a0, 1);
  g.fillRoundedRect(-far, STAGE.ground - 22, far + at.door.x + 40, 58, 26);
  g.fillStyle(0xf9e7bd, 0.8);
  g.fillRoundedRect(-far, STAGE.ground - 18, far + at.door.x + 30, 12, 6);

  const d = at.door;
  scene.add.image(d.x, d.top, 'door-inside').setOrigin(0.5, 0).setScale(0.5).setDepth(Z.inside);
  // Each leaf is fixed at its outer edge and gets narrow when the door opens.
  scene.leaves = [
    scene.add
      .image(d.x - d.width / 2, d.top, 'door-leaf')
      .setOrigin(0, 0)
      .setScale(0.5)
      .setDepth(Z.leaf),
    scene.add
      .image(d.x + d.width / 2, d.top, 'door-leaf')
      .setOrigin(0, 0)
      .setScale(-0.5, 0.5)
      .setDepth(Z.leaf),
  ];
  scene.add
    .image(d.x, STAGE.ground + 10, 'door-frame')
    .setOrigin(0.5, 1)
    .setScale(0.5)
    .setDepth(Z.frame);
  scene.lamp = scene.add
    .image(at.lamp.x, at.lamp.y, 'door-lamp-red')
    .setScale(0.5)
    .setDepth(Z.frame + 1);
  // The sign shows which slide waits behind the door.
  scene.add
    .image(at.sign.x, at.sign.y, slideKeys(scene.kind).sign)
    .setScale(0.5)
    .setDepth(Z.frame + 1);
}

/** The door opens, both walk through, climb up and slide down. Steps for the director. */
export function openDoorAndSlide(scene, at) {
  return [
    {
      name: 'door opens',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          sfx.chime();
          scene.clearSigns();
          scene.back?.setVisible(false);
          scene.lamp.setTexture('door-lamp-green');
          scene.tweens.add({ targets: scene.leaves[0], scaleX: 0.06, duration: 620, ease: 'Sine.easeInOut' });
          scene.tweens.add({
            targets: scene.leaves[1],
            scaleX: -0.06,
            duration: 620,
            ease: 'Sine.easeInOut',
            onComplete: resolve,
          });
        }),
    },
    scene.wait(200),
    // Both walk through the door and are gone for a moment.
    scene.move(scene.child, { x: at.door.x, duration: 1500, bob: 14 }, scene.piko, { x: at.door.x - 20, delay: 260 }),
    scene.together({ targets: [scene.child, scene.piko], alpha: 0, duration: 220 }),
    ...scene.slideSteps(),
  ];
}
