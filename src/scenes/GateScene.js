import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { HELP } from '../core/help.js';
import { openStation, closeStation } from '../station/station.js';
import { stageFor } from '../core/stages.js';
import { viewsOf } from '../sheets/scenes/index.js';
import { AT as DOOR } from '../obstacles/door/layout.js';
import { STAGE } from '../obstacles/stage.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

/** Where everything of the question gate is: the door of the village as at the automatic door, the question board in front of it. */
export const AT = {
  ...DOOR,
  piko: { x: 250, y: 650 },
  child: { x: 380, y: 648 },
  board: { x: 640, y: 430, r: 92 },
};

/**
 * The close-up of the question gate (Fragetor, tasks/gate/logic.js). A round board with a big
 * question mark stands before the shut door of the village. After a moment its questions open over
 * the close-up: two or three short questions about one skill, each from another angle, on a stage
 * of the stations (or on sheets where no stage plays the skill). The questions are the stations'
 * own; the gate only asks them on the way, where the child cannot walk past.
 *
 * - Every question has one try; a missed question is shown right by the stage itself.
 * - Missed questions are asked once more, as many as were missed. Each miss is a mistake.
 * - Then the door opens in any case: missed again counts as solved with help (the stage showed the
 *   answer), so the way home never stays shut.
 * - The way back at the top left of the questions leaves the gate shut, as at every obstacle.
 *
 * There is nothing to drag and no help ladder: the stage has its own pace and shows the answer.
 */
export class GateScene extends CloseUp {
  constructor() {
    super('Gate');
  }

  create() {
    this.setStage();
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.pass = 0;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawBoard();
    this.placeFigures();
    this.raiseCurtain();
    this.events.once('shutdown', () => closeStation());
    this.intro();
  }

  /** The help ladder does not climb here: the questions have their own pace. */
  update() {}

  /**
   * No help button: the questions lie over the close-up at once, and the stage gives its own hint
   * after a miss. A button that only lit up the board would show nothing the child needs.
   */
  addHelpButton() {}

  // ---------- drawing ----------

  /** A round yellow board on a post, with a big question mark: here something is asked. */
  drawBoard() {
    const b = AT.board;
    const g = this.add.graphics().setDepth(Z.machine);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(b.x, STAGE.ground + 4, 160, 26);
    g.fillStyle(0x9a6a36, 1);
    g.fillRoundedRect(b.x - 12, b.y, 24, STAGE.ground - b.y + 4, 8);
    this.board = this.add.container(b.x, b.y).setDepth(Z.machine + 1);
    const face = this.add.graphics();
    face.fillStyle(0x2d5b6b, 1);
    face.fillCircle(0, 0, b.r + 10);
    face.fillStyle(0xffe45c, 1);
    face.fillCircle(0, 0, b.r);
    const mark = this.add
      .text(0, 6, '?', {
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: '150px',
        fontStyle: 'bold',
        color: '#2d5b6b',
      })
      .setOrigin(0.5);
    this.board.add([face, mark]);
  }

  // ---------- the questions ----------

  intro() {
    // The board lights up only while the child still learns the gate (rule 26), as the parts of an automat do.
    director.play([
      this.wait(450),
      ...this.lightUp([[AT.board.x, AT.board.y, AT.board.r + 30]]),
      this.wait(150),
      () => this.ask(),
    ]);
  }

  /** The questions of this pass, each from another angle (a step of the stage, a view of the sheets). */
  items(count) {
    const p = this.task.params;
    const lang = document.documentElement.lang || 'de';
    const views = stageFor(p.skill, lang) ? [] : viewsOf(p.skill);
    return Array.from({ length: count }, (_, i) => ({
      skill: p.skill,
      difficulty: p.level,
      level: p.level,
      eased: false,
      review: Boolean(this.task.review),
      trap: null,
      ...(views.length ? { view: views[(i + this.pass) % views.length] } : {}),
    }));
  }

  ask(count = this.task.params.questions) {
    if (this.leaving || this.round.phase !== 'obstacle') return;
    this.busy = true;
    this.asking = count;
    this.questions = openStation({
      learner: app.learner,
      skill: this.task.params.skill,
      items: this.items(count),
      end: false,
      // A right answer is not said: the door that opens says it. A miss still gets the stage's spoken answer.
      silentRight: true,
      memory: (stage) => app.stageMemory(stage),
      keep: (stage, memory) => app.saveStageMemory(stage, memory),
      // The gate's one result counts (round.solve), not each question on its own; but each answer
      // brings its time, how fast a miss came and the traps it named into that result.
      onResult: (result) => {
        this.help.activity();
        this.round.answeredOn(result);
      },
      onClose: ({ results, helped = 0, finished }) => this.answered(results, finished, helped),
    });
  }

  /** The questions closed: answered to the end, or the child went back. */
  answered(results, finished, helped = 0) {
    this.questions = null;
    if (this.leaving || !this.scene.isActive()) return;
    // The child left the questions by the way back: back to the map, the gate stays shut.
    if (!finished) return this.goBack();
    // A question answered right after its hint is solved with help: a mistake, but it does not come again.
    for (let i = 0; i < helped; i++) this.round.mistake();
    if (helped > 0) this.round.helped(HELP.HINT);
    const missed = this.asking - results.filter(Boolean).length - helped;
    for (let i = 0; i < missed; i++) this.round.mistake();
    this.pass += 1;
    if (missed > 0 && this.pass === 1) return director.play([this.shake(), this.wait(300), () => this.ask(missed)]);
    if (missed > 0) this.round.helped(HELP.SOLVE);
    this.result = this.round.solve();
    director.play(openDoorAndSlide(this, AT));
  }

  /** The board shakes a little: not yet. */
  shake() {
    return this.together({
      targets: this.board,
      angle: { from: -8, to: 8 },
      duration: 110,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onStart: () => sfx.tap(),
    });
  }

  // The help ladder has nothing to show at the gate (see `update`).
  showSteps() {
    return [];
  }

  pikoTries() {
    return [];
  }

  rescue() {
    return [];
  }

  /** For the browser tests: where a part is on the screen. */
  screenOf(what) {
    return this.onScreen(what === 'back' ? this.back : AT[what]);
  }
}
