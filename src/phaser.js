/**
 * The parts of Phaser the game uses, and nothing else. Importing 'phaser' brings the whole engine
 * (physics, tilemaps, particles, filters, sound, the loader and more, about 1.9 MB), which a weak
 * phone has to download and parse before the first scene. The game draws with graphics, images,
 * containers and a few shapes, moves them with tweens and timers, and listens to taps, so only
 * those parts come in here. `phaser-src` points at Phaser's own source files (vite.config.js).
 *
 * Requiring a factory registers its `this.add.*` method, and requiring a plugin registers it for
 * every scene, so a game object or scene plugin that is not listed here does not exist in the
 * game. To use a new one (`this.add.text`, `this.load`, ...), add its module below.
 */
import CONST from 'phaser-src/const.js';
import Game from 'phaser-src/core/Game.js';
import Scene from 'phaser-src/scene/Scene.js';
import Scale from 'phaser-src/scale/index.js';
import BlendModes from 'phaser-src/renderer/BlendModes.js';
import Circle from 'phaser-src/geom/circle/index.js';
import Rectangle from 'phaser-src/geom/rectangle/index.js';
import Clamp from 'phaser-src/math/Clamp.js';
import RadToDeg from 'phaser-src/math/RadToDeg.js';
import RandomDataGenerator from 'phaser-src/math/random-data-generator/RandomDataGenerator.js';

// The core scene plugins Phaser needs to boot: events, cameras, this.add and this.make, this.scene,
// the display and update lists.
import 'phaser-src/events/EventEmitter.js';
import 'phaser-src/cameras/2d/CameraManager.js';
import 'phaser-src/gameobjects/GameObjectCreator.js';
import 'phaser-src/gameobjects/GameObjectFactory.js';
import 'phaser-src/scene/ScenePlugin.js';
import 'phaser-src/gameobjects/DisplayList.js';
import 'phaser-src/gameobjects/UpdateList.js';

// Scene plugins: this.tweens, this.time and this.input.
import 'phaser-src/tweens/TweenManager.js';
import 'phaser-src/time/Clock.js';
import 'phaser-src/input/InputPlugin.js';

// Game objects: this.add.graphics, image, text, container, circle, ellipse, star, rectangle and zone.
import 'phaser-src/gameobjects/graphics/GraphicsFactory.js';
import 'phaser-src/gameobjects/image/ImageFactory.js';
import 'phaser-src/gameobjects/text/TextFactory.js';
import 'phaser-src/gameobjects/container/ContainerFactory.js';
import 'phaser-src/gameobjects/shape/arc/ArcFactory.js';
import 'phaser-src/gameobjects/shape/ellipse/EllipseFactory.js';
import 'phaser-src/gameobjects/shape/star/StarFactory.js';
import 'phaser-src/gameobjects/shape/rectangle/RectangleFactory.js';
import 'phaser-src/gameobjects/zone/ZoneFactory.js';

const Phaser = {
  ...CONST,
  Game,
  Scene,
  Scale,
  BlendModes,
  Geom: { Circle, Rectangle },
  Math: { Clamp, RadToDeg, RandomDataGenerator },
};

export default Phaser;
