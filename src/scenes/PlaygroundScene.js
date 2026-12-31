import Phaser from '../phaser.js';
import { app } from '../app.js';
import { sfx } from '../core/sfx.js';
import { createRng, randomSeed } from '../core/random.js';
import { STAGE } from '../obstacles/stage.js';
import { stageView, isUpright } from '../core/view.js';
import * as paint from '../view/paint.js';
import { shirtColor } from '../view/face.js';
import { tapButton } from '../view/tapbutton.js';
import { drawFace, drawStars } from '../view/playgroundart.js';
import { EDGE } from '../view/place.js';
import { BACK } from './CloseUp.js';
import { BubbleTable } from './bubbletable.js';
import { bubbleKey } from '../view/bubblesart.js';
import { dealMemory, Memory } from '../playground/memory.js';
import { dealPairs, nextPairs, isPair } from '../playground/pairs.js';
import { strengthOf, strengthNow, afterGame, outcomeOf, friendMove, spotDelay } from '../playground/friend.js';

/** Where the two players stand, and where the cards they win pile up, in stage pixels. */
const BESIDE = {
  spot: { child: { x: 110, y: 690 }, friend: { x: 1175, y: 690 } },
  pile: { child: { x: 110, y: 395 }, friend: { x: 1170, y: 395 } },
};
// On a screen held upright there is no room beside the table, so they stand in front of it, each
// with its pile next to it, and the camera shows the table alone (`TABLE`, core/view.js).
const BEFORE = {
  spot: { child: { x: 300, y: 950 }, friend: { x: 980, y: 950 } },
  pile: { child: { x: 460, y: 880 }, friend: { x: 820, y: 880 } },
};
const UPRIGHT_HEIGHT = 980;
const TABLE = { from: 180, to: 1100 };
const FIGURE = 0.5;
const CARD_BACK = 0x3f8fe6;
const THINK_MS = 750; // how long the friend looks before it turns a card at memory
const SHOW_MS = 1100; // how long two different cards stay face up
const LEFT_DISC = 424; // the middle of the left round card; the right one is its mirror

/**
 * The playground: a dead end off the fork before the last village (generator.js, `WAY.playground`), where the
 * child plays for fun. Nothing here is measured for the learner model, and nothing is said: the
 * screens are pictures only.
 *
 * 1. Which game: memory (cards face down), "find the pair" (two round cards with one picture in
 *    common) or the bubbles (scenes/bubbletable.js). Pictures are shapes and digits (src/playground).
 * 2. How hard: three buttons of one, two and three stars, and nothing else to choose.
 * 3. The game. The friend always plays along at memory and "find the pair": the game plays its
 *    moves, and it gets stronger or weaker so that the child wins about two games of three
 *    (src/playground/friend.js). At the bubbles the child plays and the friend watches.
 *
 * The child plays at most two games in a round of the way, whichever they are (`PLAYGROUND_GAMES`,
 * core/round.js). A game counts from its first move, so a game only looked at costs nothing. After
 * the last one every way out leads to the map, where the tent is shut.
 *
 * The tick after a finished game leads to the games (1.) while one is left. The way back (top left)
 * leads from a game to how hard, from there to the games, and from the games to the map.
 * Started by the map with { round, onDone }.
 */
export class PlaygroundScene extends Phaser.Scene {
  constructor() {
    super('Playground');
  }

  init(data) {
    this.round = data.round ?? null;
    this.onDone = data.onDone ?? (() => {});
    this.rng = createRng(data.seed ?? randomSeed());
  }

  create() {
    this.memory = app.playgroundMemory();
    this.screen = null; // 'games' | 'levels' | 'memory' | 'pairs' | 'bubbles' | 'end'
    // The scene is the same object on every visit: without this, the way back stayed shut after the first.
    this.leaving = false;
    this.layer = null; // everything of the screen that shows now
    this.places = isUpright(this.scale) ? BEFORE : BESIDE;
    this.drawRoom();
    const { spot } = this.places;
    this.child = paint
      .child(this, spot.child.x, spot.child.y, {
        scale: FIGURE,
        shirt: shirtColor(app.guest ? null : app.profile?.avatar),
      })
      .setDepth(5);
    this.friend = paint
      .friend(this, spot.friend.x, spot.friend.y, { scale: FIGURE, animal: app.friend().animal })
      .setDepth(5);
    this.friend.scaleX = -Math.abs(this.friend.scaleX); // it looks at the table
    this.back = this.add.image(BACK.x, BACK.y, 'door-back').setScale(BACK.scale).setDepth(50);
    tapButton(this, this.back, () => this.goBack());
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
    this.cameras.main.fadeIn(250, 255, 240, 214);
    this.showGames();
  }

  /**
   * In landscape the stage is always whole on the screen, as in a close-up; held upright the table
   * is, with the players in front of it. The way back stays at its corner.
   */
  fitCamera() {
    const cam = this.cameras.main;
    const upright = isUpright(this.scale);
    // Upright the picture is higher: the figures stand below the table.
    const view = stageView(this.scale, upright ? { ...STAGE, height: UPRIGHT_HEIGHT } : STAGE, TABLE);
    cam.setZoom(view.zoom);
    cam.centerOn(view.x, view.y);
    this.setPlaces(upright ? BEFORE : BESIDE);
    const at = (p) => [
      view.x + (p.x - this.scale.width / 2) / cam.zoom,
      view.y + (p.y - this.scale.height / 2) / cam.zoom,
    ];
    this.back?.setPosition(...at(BACK)).setScale(BACK.scale / cam.zoom);
  }

  /** The device was turned: the players and the cards they won go to their other places. */
  setPlaces(places) {
    if (places === this.places) return;
    const old = this.places;
    this.places = places;
    for (const who of ['child', 'friend']) {
      this[who].setPosition(places.spot[who].x, places.spot[who].y);
      for (const card of this.piles?.filter((p) => p.who === who) ?? []) {
        card.x += places.pile[who].x - old.pile[who].x;
        card.y += places.pile[who].y - old.pile[who].y;
      }
    }
    if (this.turnGlow) this.showTurn();
  }

  /** Inside the tent: warm stripes, and a big green table where the cards lie. */
  drawRoom() {
    const g = this.add.graphics().setDepth(0);
    const far = 2600;
    g.fillStyle(0xfff0d6, 1);
    g.fillRect(-far, -far, 2 * far + STAGE.width, 2 * far + STAGE.height);
    for (let x = -far; x < STAGE.width + far; x += 160) {
      g.fillStyle(0xffd9c2, 1);
      g.fillRect(x, -far, 80, far + STAGE.height);
    }
    g.fillStyle(0xe7b077, 1);
    g.fillRect(-far, STAGE.ground - 20, 2 * far + STAGE.width, far);
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(206, 86, 880, 600, 40);
    g.fillStyle(0x4fae57, 1);
    g.fillRoundedRect(200, 76, 880, 600, 40);
    g.fillStyle(0x5fbf66, 1);
    g.fillRoundedRect(216, 92, 848, 568, 32);
  }

  // ---------- screens ----------

  /** Clears the screen that showed: its things, its timers and its tweens. */
  clearScreen() {
    this.time.removeAllEvents();
    this.bubbles?.destroy();
    this.bubbles = null;
    if (this.layer) {
      for (const thing of this.layer.list) this.tweens.killTweensOf(thing);
      this.tweens.killTweensOf(this.layer);
      this.layer.destroy();
    }
    this.layer = this.add.container(0, 0).setDepth(10);
    this.friendHand?.destroy();
    this.friendHand = null;
    this.turnGlow?.destroy();
    this.turnGlow = null;
    this.busy = false;
    this.resting = false;
    this.token = (this.token ?? 0) + 1; // a step that waited and finds another token stops
  }

  /** A big button on the table: `draw` gives its picture; a tap runs `onTap`. */
  button(x, y, w, h, draw, onTap, { fill = 0xffffff, glow = false } = {}) {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.18);
    g.fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w, h, 26);
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    g.lineStyle(glow ? 8 : 5, glow ? 0xffc21a : EDGE, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 26);
    const c = this.add.container(x, y, [g, ...[draw()].flat()]);
    c.setSize(w, h);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.92, duration: 80, yoyo: true }));
    c.on('pointerup', () => {
      sfx.tap();
      onTap();
    });
    this.layer.add(c);
    return c;
  }

  /** Screen 1: which game. */
  showGames() {
    this.clearScreen();
    this.screen = 'games';
    this.setPlayers(null);
    const games = [
      ['memory', () => this.memoryIcon()],
      ['pairs', () => this.pairsIcon()],
      ['bubbles', () => this.bubblesIcon()],
    ];
    games.forEach(([game, icon], i) => {
      const draw = () => this.add.container(0, 0, icon()).setScale(0.76);
      this.button(640 + (i - 1) * 284, 376, 262, 330, draw, () => this.showLevels(game), {
        glow: this.memory.last?.game === game,
      }).setName(`game-${game}`);
    });
  }

  /** The picture of memory: four cards, two face down and two the same, face up. */
  memoryIcon() {
    const parts = [];
    const cards = [
      [-70, -80, null],
      [70, -80, { shape: 'star', color: '#ffeb3b' }],
      [-70, 80, { shape: 'star', color: '#ffeb3b' }],
      [70, 80, null],
    ];
    for (const [x, y, face] of cards) parts.push(...this.cardPicture(x, y, 112, 136, face));
    return parts;
  }

  /** The picture of "find the pair": two round cards, the same red heart on both. */
  pairsIcon() {
    const g = this.add.graphics();
    for (const [x, y] of [
      [-70, -64],
      [64, 76],
    ]) {
      g.fillStyle(0x000000, 0.15);
      g.fillCircle(x + 3, y + 6, 92);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x, y, 92);
      g.lineStyle(5, EDGE, 1);
      g.strokeCircle(x, y, 92);
    }
    const put = (face, x, y, s) => Object.assign(drawFace(this, face, s), { x, y });
    return [
      g,
      put({ shape: 'heart', color: '#c62828' }, -100, -80, 64),
      put({ shape: 'triangle', color: '#1f3a9e' }, -40, -28, 54),
      put({ digit: 3, color: '#26c6da' }, -40, -112, 54),
      put({ shape: 'heart', color: '#c62828' }, 94, 60, 64),
      put({ shape: 'circle', color: '#ffeb3b' }, 34, 100, 54),
      put({ digit: 7, color: '#1f3a9e' }, 40, 34, 50),
    ];
  }

  /** The picture of the bubbles: a row of them above, one flying up along its dots to two of its kind. */
  bubblesIcon() {
    const bubble = (kind, x, y) => this.add.image(x, y, bubbleKey(kind)).setDisplaySize(82, 82);
    const line = this.add.graphics();
    line.fillStyle(EDGE, 0.75);
    for (const [x, y] of [
      [0, 44],
      [0, 20],
      [0, -4],
    ])
      line.fillCircle(x, y, 6);
    return [
      line,
      ...[1, 0, 3].map((kind, i) => bubble(kind, (i - 1) * 84, -140)),
      ...[2, 2].map((kind, i) => bubble(kind, (i - 0.5) * 84, -67)),
      bubble(2, 0, 110),
    ];
  }

  /** A card as a picture: face down (blue with a ring) or face up. */
  cardPicture(x, y, w, h, face) {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.18);
    g.fillRoundedRect(x - w / 2 + 3, y - h / 2 + 6, w, h, 14);
    g.fillStyle(face ? 0xffffff : CARD_BACK, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    g.lineStyle(4, EDGE, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    if (!face) {
      g.lineStyle(6, 0xffffff, 0.85);
      g.strokeCircle(x, y, Math.min(w, h) * 0.24);
      return [g];
    }
    const f = drawFace(this, face, Math.min(w, h) * 0.7);
    f.setPosition(x, y);
    return [g, f];
  }

  /** Screen 2: how hard, three big buttons of one, two and three stars. */
  showLevels(game) {
    this.clearScreen();
    this.screen = 'levels';
    this.gameId = game;
    this.setPlayers(null);
    const { last } = this.memory;
    for (const level of [1, 2, 3]) {
      const draw = () => drawStars(this, level, 64);
      this.button(640 + (level - 2) * 270, 376, 230, 230, draw, () => this.start(game, level), {
        glow: last?.game === game && last.level === level,
      }).setName(`level-${level}`);
    }
  }

  /** Who stands at the table: the child always; the friend steps back at the bubbles, which are for one. */
  setPlayers(together) {
    this.together = !!together;
    this.scores = { child: 0, friend: 0 };
    this.piles?.forEach((p) => p.destroy());
    this.piles = [];
    this.friend.setAlpha(together === false ? 0.45 : 1);
  }

  start(game, level) {
    this.begun = false;
    this.memory = { ...this.memory, last: { game, level } };
    app.savePlaygroundMemory(this.memory);
    this.level = level;
    this.strength = strengthOf(this.memory, game, level);
    if (game === 'memory') this.startMemory(level);
    else if (game === 'pairs') this.startPairs(level);
    else this.startBubbles(level);
  }

  /** The friend's strength as the game stands now: it catches up when it is behind. */
  friendStrength() {
    return strengthNow(this.strength, this.scores.child, this.scores.friend);
  }

  /** The first move of a game: from now on it is one of the child's games of this round. */
  begin() {
    if (this.begun) return;
    this.begun = true;
    this.round?.gameBegun();
  }

  /** May the child play another game? Without a round (a test probe) always. */
  mayPlay() {
    return !this.round || this.round.gamesLeft() > 0;
  }

  /** The tick after a game: to the games, so the child can pick another, or to the map after the last one. */
  afterTick() {
    if (this.mayPlay()) this.showGames();
    else this.leave();
  }

  /** The way back: from a game to how hard, from there to the games, from the games to the map. */
  goBack() {
    sfx.tap();
    if (this.screen === 'games') return this.leave();
    if (this.screen === 'levels') return this.showGames();
    return this.mayPlay() ? this.showLevels(this.gameId) : this.leave();
  }

  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(220, 255, 240, 214);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      const done = this.onDone;
      this.scene.stop();
      done();
    });
  }

  // ---------- memory ----------

  startMemory(level) {
    this.clearScreen();
    this.screen = 'memory';
    this.setPlayers(true);
    const deal = dealMemory(level, this.rng);
    this.gameId = 'memory';
    this.mem = new Memory(deal);
    this.seen = new Map(); // card index -> pair: what was face up before (the friend may remember it)
    this.turnOf = 'child';
    const area = { x: 236, y: 108, width: 808, height: 536 };
    const gap = 14;
    const w = Math.min(
      (area.width - gap * (deal.cols - 1)) / deal.cols,
      ((area.height - gap * (deal.rows - 1)) / deal.rows) * 0.87,
      170,
    );
    const h = w / 0.87;
    const left = area.x + (area.width - (deal.cols * w + (deal.cols - 1) * gap)) / 2 + w / 2;
    const top = area.y + (area.height - (deal.rows * h + (deal.rows - 1) * gap)) / 2 + h / 2;
    this.cards = deal.cards.map((card, i) => {
      const x = left + (i % deal.cols) * (w + gap);
      const y = top + Math.floor(i / deal.cols) * (h + gap);
      const back = this.add.container(0, 0, this.cardPicture(0, 0, w, h, null));
      const front = this.add.container(0, 0, this.cardPicture(0, 0, w, h, card.face)).setVisible(false);
      const c = this.add.container(x, y, [back, front]).setName(`card-${i}`);
      c.back = back;
      c.front = front;
      c.setSize(w, h);
      c.setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.childTurns(i));
      this.layer.add(c);
      return c;
    });
    this.showTurn();
  }

  /** A soft glow under whoever's turn it is. */
  showTurn() {
    this.turnGlow?.destroy();
    this.turnGlow = null;
    const at = this.places.spot[this.turnOf];
    this.turnGlow = paint.glow(this, at.x, at.y - 120, 130).setDepth(4);
  }

  flip(i, up) {
    const c = this.cards[i];
    return new Promise((resolve) => {
      this.tweens.add({
        targets: c,
        scaleX: 0,
        duration: 110,
        onComplete: () => {
          c.front.setVisible(up);
          c.back.setVisible(!up);
          this.tweens.add({ targets: c, scaleX: 1, duration: 110, onComplete: resolve });
        },
      });
    });
  }

  childTurns(i) {
    if (this.busy || this.turnOf !== 'child' || !this.mem.canTurn(i)) return;
    this.begin();
    this.turnCard(i);
  }

  /** Turns a card for whoever's turn it is, and plays what follows. */
  async turnCard(i) {
    const result = this.mem.turn(i);
    if (!result) return;
    const token = this.token;
    this.busy = true;
    sfx.pop();
    await this.flip(i, true);
    if (token !== this.token) return;
    this.seen.set(i, this.mem.deal.cards[i].pair);
    if (result === 'first') {
      this.busy = this.turnOf === 'friend';
      return;
    }
    if (result === 'pair') {
      const pair = [...this.mem.found].filter((k) => !this.cards[k].taken);
      for (const k of pair) this.seen.delete(k);
      sfx.chime();
      await this.takeCards(
        pair.map((k) => this.cards[k]),
        this.turnOf,
      );
      if (token !== this.token) return;
      if (this.mem.done) return this.endGame();
      // A pair: the same player goes again.
      this.busy = false;
      if (this.turnOf === 'friend') this.friendTurn();
      return;
    }
    // Two different cards: they stay a moment, go back, and the other player goes.
    await this.pause(SHOW_MS);
    if (token !== this.token) return;
    const back = this.mem.cover();
    sfx.tap();
    await Promise.all(back.map((k) => this.flip(k, false)));
    if (token !== this.token) return;
    this.turnOf = this.turnOf === 'child' ? 'friend' : 'child';
    this.showTurn();
    this.busy = false;
    if (this.turnOf === 'friend') this.friendTurn();
  }

  /** The friend's move at memory: it looks, turns one card, looks again, turns the second. */
  async friendTurn() {
    this.busy = true;
    const token = this.token;
    const move = friendMove(this.mem, this.seen, this.friendStrength(), this.rng);
    await this.pause(THINK_MS);
    if (token !== this.token) return;
    await this.pointFriend(this.cards[move.first]);
    if (token !== this.token) return;
    await this.turnCard(move.first);
    if (token !== this.token) return;
    this.busy = true;
    await this.pause(THINK_MS);
    if (token !== this.token) return;
    const second = move.second(this.mem.deal.cards[move.first].pair);
    await this.pointFriend(this.cards[second]);
    if (token !== this.token) return;
    this.friendHand?.destroy();
    this.friendHand = null;
    await this.turnCard(second);
  }

  /** The friend's paw (Piko's hand) goes to a thing on the table and taps it. */
  pointFriend(thing) {
    this.friendHand?.destroy();
    this.friendHand = paint.hand(this, thing.x, thing.y - 10).setDepth(40);
    this.hop(this.friend);
    return this.pause(450);
  }

  // ---------- find the pair ----------

  startPairs(level) {
    this.clearScreen();
    this.screen = 'pairs';
    this.setPlayers(true);
    this.gameId = 'pairs';
    this.deal = dealPairs(level, this.rng);
    this.showCards();
  }

  /** The two round cards of this turn, and the friend's clock. */
  showCards() {
    const R = 200;
    this.discs = [
      { card: this.deal.left, x: LEFT_DISC, y: 376 },
      { card: this.deal.right, x: 1280 - LEFT_DISC, y: 376 },
    ].map(({ card, x, y }, side) => {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.18);
      g.fillCircle(4, 8, R);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(0, 0, R);
      g.lineStyle(6, EDGE, 1);
      g.strokeCircle(0, 0, R);
      const disc = this.add.container(x, y, [g]).setName(`disc-${side}`);
      disc.pictures = card.map((p) => {
        const size = R * (card.length <= 3 ? 0.6 : card.length <= 5 ? 0.5 : 0.42) * p.size;
        const f = drawFace(this, p.symbol, size)
          .setPosition(p.x * R, p.y * R)
          .setAngle(p.angle)
          .setName(`pic-${side}-${p.symbol.id}`);
        f.symbol = p.symbol;
        f.setSize(size, size);
        f.setInteractive({ useHandCursor: true });
        f.on('pointerdown', () => this.childPicks(f));
        disc.add(f);
        return f;
      });
      this.layer.add(disc);
      return disc;
    });
    this.discs[1].setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: this.discs[1], scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.busy = false;
    this.friendClock = this.time.delayedCall(spotDelay(this.level, this.friendStrength(), this.rng), () =>
      this.friendSpots(),
    );
  }

  /** The child tapped a picture: the pair, or a shake and a short rest. */
  childPicks(f) {
    if (this.busy || this.resting || this.screen !== 'pairs') return;
    this.begin();
    if (!isPair(this.deal, f.symbol.id)) {
      // A short rest for the child only: the friend keeps looking.
      sfx.boing();
      this.resting = true;
      const x = f.x;
      this.tweens.add({
        targets: f,
        x: x + 10,
        duration: 60,
        yoyo: true,
        repeat: 3,
        onComplete: () => ((f.x = x), (this.resting = false)),
      });
      return;
    }
    this.won('child');
  }

  /** The friend found the pair: its paw shows it, and a moment later the card is the friend's. */
  async friendSpots() {
    if (this.busy || this.screen !== 'pairs') return;
    const picture = this.discs[1].pictures.find((f) => f.symbol.id === this.deal.shared);
    const at = { x: this.discs[1].x + picture.x, y: this.discs[1].y + picture.y };
    this.friendHand?.destroy();
    this.friendHand = paint.hand(this, at.x, at.y - 10).setDepth(40);
    this.hop(this.friend);
    // The child can still be first while the paw comes down.
    this.friendClock = this.time.delayedCall(600, () => this.won('friend'));
  }

  /** Who found the pair gets the left card; then the next card comes. */
  async won(who) {
    if (this.busy) return;
    this.begin();
    this.busy = true;
    this.friendClock?.remove();
    this.friendHand?.destroy();
    this.friendHand = null;
    sfx.chime();
    const token = this.token;
    const pairs = this.discs.map((d) => d.pictures.find((f) => f.symbol.id === this.deal.shared));
    for (const f of pairs) this.tweens.add({ targets: f, scale: 1.35, duration: 220, yoyo: true, repeat: 1 });
    this.hop(who === 'child' ? this.child : this.friend);
    await this.pause(700);
    if (token !== this.token) return;
    const [left, right] = this.discs;
    await this.takeCards([left], who);
    if (token !== this.token) return;
    if (this.deal.round >= this.deal.rounds) return this.endGame();
    // The right card slides to the left, as it is; a new one comes on the right.
    await new Promise((resolve) =>
      this.tweens.add({ targets: right, x: LEFT_DISC, duration: 350, ease: 'Sine.easeInOut', onComplete: resolve }),
    );
    if (token !== this.token) return;
    right.destroy();
    this.deal = nextPairs(this.deal, this.rng);
    this.showCards();
  }

  // ---------- the bubbles ----------

  startBubbles(level) {
    this.clearScreen();
    this.screen = 'bubbles';
    this.setPlayers(false);
    this.gameId = 'bubbles';
    this.bubbles = new BubbleTable(this, level, {
      demo: !this.memory.shot, // the child never shot a bubble: a hand shows how
      onShot: () => {
        this.begin();
        if (this.memory.shot) return;
        this.memory = { ...this.memory, shot: true };
        app.savePlaygroundMemory(this.memory);
      },
      onDone: () => this.endGame(),
    });
  }

  // ---------- the end of a game ----------

  /** Cards a player won fly to that player's pile. */
  takeCards(things, who) {
    this.scores[who] += 1;
    const pile = this.places.pile[who];
    const height = this.piles.filter((p) => p.who === who).length;
    return Promise.all(
      things.map(
        (thing, k) =>
          new Promise((resolve) => {
            thing.taken = true;
            thing.disableInteractive?.();
            this.tweens.add({
              targets: thing,
              x: pile.x + k * 6,
              y: pile.y - height * 10 - k * 4,
              scale: 0.32,
              duration: 450,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                thing.who = who;
                this.piles.push(thing);
                this.layer.bringToTop(thing);
                resolve();
              },
            });
          }),
      ),
    );
  }

  /**
   * The game is over: a fanfare. With the friend, the winner's pile glows and the winner
   * hops (both at a draw); the friend's strength moves for the next game. Then the tick leads
   * back to the games, where the child picks the next one; after the last game it leads to the map.
   */
  async endGame() {
    this.busy = true;
    this.screen = 'end';
    this.turnGlow?.destroy();
    this.turnGlow = null;
    this.friendHand?.destroy();
    this.friendHand = null;
    let winners = ['child'];
    if (this.together) {
      const outcome = outcomeOf(this.scores.child, this.scores.friend);
      this.memory = afterGame(this.memory, this.gameId, this.level, outcome);
      app.savePlaygroundMemory(this.memory);
      winners = outcome === 'win' ? ['child'] : outcome === 'loss' ? ['friend'] : ['child', 'friend'];
      this.lastOutcome = outcome;
    }
    sfx.fanfare();
    for (const who of winners) {
      if (this.piles.length) {
        const at = this.places.pile[who];
        const glow = paint.glow(this, at.x, at.y, 110).setDepth(9);
        this.layer.add(glow);
      }
      this.hop(who === 'child' ? this.child : this.friend, 3);
    }
    this.confetti();
    await this.pause(1600);
    const next = paint.nextButton(this, 640, 376).setDepth(45).setName('next');
    next.setSize(150, 150);
    next.setInteractive({ useHandCursor: true });
    next.once('pointerup', () => {
      sfx.tap();
      this.afterTick();
    });
    this.layer.add(next);
    this.tweens.add({ targets: next, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  confetti() {
    const colours = [0xf0566a, 0xffcf33, 0x4aa8f0, 0xff9ad5, 0x58d26a];
    for (let k = 0; k < 40; k++) {
      const dot = this.add
        .rectangle(this.rng.range(200, 1080), -20, 14, 20, colours[k % colours.length])
        .setDepth(44)
        .setAngle(this.rng.range(0, 180));
      this.layer.add(dot);
      this.tweens.add({
        targets: dot,
        y: this.rng.range(500, 700),
        angle: dot.angle + 360,
        duration: this.rng.range(1200, 2200),
        delay: this.rng.range(0, 500),
        ease: 'Quad.easeIn',
        onComplete: () => dot.destroy(),
      });
    }
  }

  // ---------- small steps ----------

  pause(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  hop(figure, times = 1) {
    this.tweens.add({
      targets: figure.body,
      y: figure.body.y - 40,
      duration: 170,
      yoyo: true,
      repeat: times - 1,
      ease: 'Quad.easeOut',
    });
  }

  // ---------- for the browser tests ----------

  /** Where a thing of the screen (by name) is, in page pixels. */
  screenOf(name) {
    const find = (list) => {
      for (const t of list) {
        if (t.name === name) return t;
        if (t.list) {
          const inner = find(t.list);
          if (inner) return { x: t.x + inner.x, y: t.y + inner.y, name };
        }
      }
      return null;
    };
    const thing = find(this.layer.list);
    if (!thing) return null;
    return this.pageOf(thing);
  }

  /** A point of the stage in page pixels. */
  pageOf({ x, y }) {
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return {
      x: box.left + (x - cam.worldView.x) * cam.zoom * k,
      y: box.top + (y - cam.worldView.y) * cam.zoom * k,
    };
  }
}
