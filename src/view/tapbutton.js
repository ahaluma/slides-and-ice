import Phaser from '../phaser.js';
import { isTap } from '../core/tap.js';

/**
 * A button at the edge of the game (Home, the way back) that answers only real taps
 * (see core/tap.js), and still feels quick:
 *
 * - It sinks in the moment a finger touches it, so the child sees at once that it was hit.
 * - It acts when the finger lets go, wherever that is: a small slide off the button still counts.
 * - It can be hit a little outside its picture (`reach`: the hit circle's radius as a share of
 *   the picture's width), because the picture is small on a phone.
 *
 * A thumb that rests on it while the hand holds the phone only makes it sink, and nothing happens.
 */
export function tapButton(scene, obj, onTap, { reach = 0.75 } = {}) {
  const w = obj.width;
  const h = obj.height;
  obj.setInteractive({
    hitArea: new Phaser.Geom.Circle(w / 2, h / 2, w * reach),
    hitAreaCallback: Phaser.Geom.Circle.Contains,
    useHandCursor: true,
  });
  let press = null;
  obj.on('pointerdown', (pointer) => {
    if (press) return;
    press = { id: pointer.id, time: pointer.downTime, x: pointer.downX, y: pointer.downY, scale: obj.scale };
    obj.setScale(press.scale * 0.88);
  });
  const release = (pointer) => {
    if (!press || pointer.id !== press.id) return;
    const down = press;
    press = null;
    if (obj.active) obj.setScale(down.scale);
    if (isTap(down, { time: pointer.upTime, x: pointer.upX, y: pointer.upY })) onTap();
  };
  scene.input.on('pointerup', release);
  scene.input.on('pointerupoutside', release);
  obj.once('destroy', () => {
    scene.input.off('pointerup', release);
    scene.input.off('pointerupoutside', release);
  });
  return obj;
}
