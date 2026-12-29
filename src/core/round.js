import { Graph } from './graph.js';
import { HELP } from './help.js';
import { trapOf, FAST_MS, TRAPS_PER_TASK } from './traps.js';

/**
 * The state of one round, and the only one: where the child is, what is solved, and what is
 * going on right now. The map, the close-up view and the flow all read and change this object;
 * none of them keeps flags of its own.
 *
 * A round is always in exactly one phase:
 *
 *   intro     the greeting; nothing can be tapped yet
 *   map       the child chooses where to go
 *   walking   the figures are on their way along `route`
 *   obstacle  the close-up view of one obstacle (`active`)
 *   games     at the playground, a dead end off the start: games for fun, nothing is measured
 *   reward    the obstacle is solved: through the door or over the bridge, and down the slide
 *   home      the rest of the way is free; they walk home by themselves
 *   end       arrived; only "next" is left
 *
 * Every change goes through one of the methods below. A method that does not fit the current
 * phase changes nothing and returns false (or null), so a late tap or a timer that fires twice
 * cannot leave the round in a half state. A new round is a new object; nothing is carried over.
 * Each finished task goes to `onResult` right away, so a round that is stopped early still
 * counts for what the child did.
 *
 * How the child answers (docs/learner-model.md): the close-up says when the child can answer
 * (`ready`: the question and the animations are over) and passes each wrong answer to
 * `mistake(answer)`. The round names the wrong answer with the task type (`taskType(id)`, a
 * trap from core/traps.js), measures the time from `ready` to the answer, and counts taps while
 * the question still played (`tapEarly`). Time is never a mistake.
 */
export const PHASES = ['intro', 'map', 'walking', 'obstacle', 'reward', 'games', 'home', 'end'];

/** How many games the child may play at the playground in one round, all games together. */
export const PLAYGROUND_GAMES = 2;

export class Round {
  constructor(mission, { onResult = null, now = () => Date.now(), taskType = null } = {}) {
    this.mission = mission;
    this.onResult = onResult;
    this.taskType = taskType;
    this.now = now;
    this.graph = new Graph(mission);
    this.phase = 'intro';
    this.at = mission.start;
    this.solved = new Set();
    this.route = null; // walking: { path, then } - `then` is the obstacle waiting at the end, or null
    this.active = null; // obstacle and reward: { obstacle, task, edge, from, to, mistakes, maxHelp }
    this.results = []; // what the learner model gets, one entry per finished task
    this.routes = new Map(); // crossing id -> 'short' | 'detour': the way the child tried first
    this.gamesPlayed = 0; // at the playground, at most PLAYGROUND_GAMES
    this.door = null; // { node, edge }: the closed village the child went into, and the way it came in
  }

  /**
   * The ways open besides the solved ones: the way the child came into a village it has not
   * solved yet. Every way of a village needs its task (generator.js), but going back out is
   * always possible. A set of edge ids, or null.
   */
  openWays() {
    if (!this.door || this.door.node !== this.at || !this.graph.openObstacle(this.at, this.solved)) return null;
    return new Set([this.door.edge]);
  }

  /** The greeting is over. */
  begin() {
    if (this.phase !== 'intro') return false;
    this.phase = 'map';
    return true;
  }

  /**
   * The child tapped a place. Returns the route: { path, then }.
   * `path` are the node ids to walk. It ends in front of the first closed way, or at the place
   * itself. `then` is the obstacle waiting there as { obstacle, edge, to }, or null: a closed
   * bridge, the village whose obstacle locks the way on, or the tapped village when its own
   * obstacle is still closed. A village locks every way to and from it (see generator.js): the
   * child walks in up to its door, and only the way it came in stays open until the village is
   * solved, so walking back is always possible and no way leads past it. Returns null when there is no way, when the child is already there with nothing
   * to do, or when it is not the time to walk.
   */
  walkTo(target) {
    if (this.phase !== 'map') return null;
    const open = this.openWays();
    const full = this.graph.findPath(this.at, target, { solved: this.solved, open });
    if (!full) return null;
    const path = [full[0]];
    let then = null;
    for (let i = 1; i < full.length && !then; i++) {
      const edge = this.graph.edgeBetween(full[i - 1], full[i]);
      if (open?.has(edge.id) || this.graph.isOpen(edge, this.solved)) path.push(full[i]);
      else {
        then = this.blocker(edge, full[i - 1], full[i]);
        // A closed village ahead: the child walks in, up to its door.
        if (then && !then.edge && then.to === full[i]) path.push(full[i]);
      }
    }
    if (!then) {
      const own = this.graph.openObstacle(target, this.solved);
      if (own) then = { obstacle: own, edge: null, to: target };
    }
    if (path.length === 1 && !then) return null;
    this.route = { path, then };
    this.phase = 'walking';
    return this.route;
  }

  /**
   * The child tapped a bridge. A closed bridge is reached from the bank that is nearer by open
   * ways (it opens from both banks) and solving it leads to the other bank. An open bridge is
   * simply crossed. Returns the route like `walkTo`, or null.
   */
  walkToBridge(edgeId) {
    if (this.phase !== 'map') return null;
    const edge = this.graph.edges.find((e) => e.id === edgeId);
    if (!edge?.obstacle) return null;
    const task = edge.obstacle.taskId;
    const ways = [edge.from, edge.to]
      .map((bank) => ({
        bank,
        path: this.graph.findPath(this.at, bank, { solved: this.solved, avoidTask: task, open: this.openWays() }),
      }))
      .filter((w) => w.path && !this.graph.walkable(w.path, this.solved, this.openWays()).blockedBy)
      .sort((a, b) => this.graph.pathLength(a.path) - this.graph.pathLength(b.path));
    if (!ways.length) return this.walkTo(edge.from); // something else is in the way first
    const { bank, path } = ways[0];
    const far = this.graph.other(edge, bank);
    if (this.solved.has(task)) return this.walkTo(far);
    this.route = { path, then: { obstacle: edge.obstacle, edge: edge.id, to: far } };
    this.phase = 'walking';
    return this.route;
  }

  /** The obstacle that keeps `edge` closed when walking from `a` to `b`, and where solving it leads. */
  blocker(edge, a, b) {
    if (edge.obstacle && !this.solved.has(edge.obstacle.taskId))
      return { obstacle: edge.obstacle, edge: edge.id, to: b };
    for (const node of [a, b]) {
      const own = this.graph
        .node(node)
        .obstacles?.find((o) => edge.requires.includes(o.taskId) && !this.solved.has(o.taskId));
      if (own) return { obstacle: own, edge: null, to: node };
    }
    return null;
  }

  /**
   * The figures reached the end of the route. Opens the obstacle waiting there (phase
   * 'obstacle') or goes back to the map. Returns the new phase.
   */
  arrive() {
    if (this.phase !== 'walking') return null;
    const { path, then } = this.route;
    this.route = null;
    this.at = path[path.length - 1];
    // Into a closed village: remember the way in, the child may go back out of it.
    if (then && !then.edge && then.to === this.at && path.length > 1)
      this.door = { node: this.at, edge: this.graph.edgeBetween(path[path.length - 2], this.at).id };
    if (!then) {
      this.phase = 'map';
      return this.phase;
    }
    this.active = {
      obstacle: then.obstacle,
      task: this.mission.tasks[then.obstacle.taskId],
      edge: then.edge,
      from: this.at,
      to: then.to,
      mistakes: 0,
      maxHelp: HELP.NONE,
      since: this.now(),
      readyAt: null,
      ms: null,
      traps: [],
      fastWrong: 0,
      early: 0,
    };
    this.phase = 'obstacle';
    return this.phase;
  }

  /** Is the child at the playground (a dead end with games, generator.js `WAY.playground`)? */
  atPlayground() {
    return this.graph.node(this.at)?.type === 'playground';
  }

  /** How many games the child may still play at the playground in this round. */
  gamesLeft() {
    return PLAYGROUND_GAMES - this.gamesPlayed;
  }

  /**
   * At the playground, after walking there: the games open, unless all games of this round are
   * played. Nothing in them counts for the learner model.
   */
  play() {
    if (this.phase !== 'map' || !this.atPlayground() || this.gamesLeft() <= 0) return false;
    this.phase = 'games';
    return true;
  }

  /** A game at the playground really began (its first move): it is one of the games of this round. */
  gameBegun() {
    if (this.phase !== 'games' || this.gamesLeft() <= 0) return false;
    this.gamesPlayed += 1;
    return true;
  }

  /** Back from the games to the map. */
  played() {
    if (this.phase !== 'games') return false;
    this.phase = 'map';
    return true;
  }

  /** The child can answer now: the question and the animations are over. The answer clock starts. */
  ready() {
    if (this.phase !== 'obstacle') return false;
    this.active.readyAt = this.now();
    this.active.asked = true;
    return true;
  }

  /**
   * A tap while the question still plays (before the child could answer the first time). Taps
   * during later animations (the rest after a mistake, Piko's help) do not count: there a tap is
   * mostly following Piko's hand or waiting, not hurrying past the question.
   */
  tapEarly() {
    if (this.phase !== 'obstacle' || this.active.asked) return false;
    this.active.early = (this.active.early ?? 0) + 1;
    return true;
  }

  /** Milliseconds since the child could answer, or null when not known. Stops the clock. */
  answerTime() {
    const a = this.active;
    if (a.readyAt == null) return null; // also for an obstacle opened before the clock was kept
    const ms = Math.max(0, this.now() - a.readyAt);
    a.readyAt = null;
    if (a.ms == null) a.ms = ms;
    return ms;
  }

  /**
   * An answer given at the question gate, over the close-up: its questions keep their own
   * clock, so the answer comes with its time and the traps it named (a sheet's or a stage's result:
   * { mistakes, ms, traps }). The time of the first answer is the task's answer time; a first answer
   * that did not fit and came faster than FAST_MS counts as fast wrong. The mistakes themselves are
   * counted by the gate (`mistake`), once it knows how the questions ended.
   */
  answeredOn({ mistakes = 0, ms = null, traps = [] } = {}) {
    if (this.phase !== 'obstacle') return false;
    const a = this.active;
    a.asked = true;
    a.readyAt = null;
    if (ms != null && a.ms == null) a.ms = ms;
    if (mistakes > 0 && ms != null && ms < FAST_MS) a.fastWrong = (a.fastWrong ?? 0) + 1;
    a.traps ??= [];
    for (const trap of traps ?? []) if (trap?.id && a.traps.length < TRAPS_PER_TASK) a.traps.push(trap);
    return true;
  }

  /** A right answer that does not end the task yet (one jar of several): the answer clock stops. */
  answered() {
    if (this.phase !== 'obstacle') return false;
    this.answerTime();
    return true;
  }

  /**
   * A wrong answer at the obstacle. `answer` is what the child gave, as the task type's `trapOf`
   * reads it (a basket's amount, { inside }, { bowl, jar }); without it nothing is named.
   */
  mistake(answer) {
    if (this.phase !== 'obstacle') return false;
    const a = this.active;
    a.mistakes += 1;
    const ms = this.answerTime();
    const fast = ms != null && ms < FAST_MS;
    if (fast) a.fastWrong = (a.fastWrong ?? 0) + 1;
    if (answer !== undefined && this.taskType) {
      let type;
      try {
        type = this.taskType(a.task.type);
      } catch {
        type = null;
      }
      const id = trapOf(type, a.task.params, answer);
      a.traps ??= [];
      if (id && a.traps.length < TRAPS_PER_TASK) a.traps.push(fast ? { id, fast: true } : { id });
    }
    return true;
  }

  /** Help was given at the obstacle; the highest level is kept. */
  helped(level) {
    if (this.phase !== 'obstacle') return false;
    this.active.maxHelp = Math.max(this.active.maxHelp, level);
    return true;
  }

  /**
   * Is there a way home that does not need this obstacle? Then the child may leave it unsolved,
   * and Piko never solves it for the child (see core/help.js, `canFail`).
   */
  canAvoid() {
    if (this.phase !== 'obstacle') return false;
    return (
      this.graph.findPath(this.at, this.mission.goal, { avoidTask: this.active.task.id, open: this.openWays() }) !==
      null
    );
  }

  /** The obstacle is solved: its way stays open for the rest of the round. Returns the result. */
  solve() {
    if (this.phase !== 'obstacle') return null;
    this.answerTime();
    this.solved.add(this.active.task.id);
    this.phase = 'reward';
    return this.finish(true);
  }

  /**
   * The child leaves the obstacle unsolved and goes back to the map. Returns the result, or null
   * when the child only looked and left: without a mistake and without help nothing was tried,
   * and nothing is recorded.
   */
  leave() {
    if (this.phase !== 'obstacle') return null;
    const tried = this.active.mistakes > 0 || this.active.maxHelp > 0;
    const result = tried ? this.finish(false) : null;
    this.active = null;
    this.phase = 'map';
    return result;
  }

  /**
   * Was the obstacle just solved the last one on the way home? Then the slide behind it lands at
   * the ice-cream cart. True only between solving and the end of the slide (phase 'reward').
   */
  isLast() {
    if (this.phase !== 'reward') return false;
    return this.graph.freePath(this.active.to, this.mission.goal, this.solved) !== null;
  }

  /** Through and down the slide: the child stands on the far side. */
  rewarded() {
    if (this.phase !== 'reward') return false;
    this.at = this.active.to;
    this.active = null;
    this.phase = 'map';
    return true;
  }

  /** The way home when nothing is left in between: node ids from here to the goal, or null. */
  wayHome() {
    return this.graph.freePath(this.at, this.mission.goal, this.solved);
  }

  /**
   * The ways that lead on towards home from here: node ids of the next places, the shortest way
   * first. At a fork before a stretch these are both ways, so a hint can show each in turn and
   * the choice stays the child's. Never a way back, nor the playground. In a village whose task
   * is still open it is the village itself: nothing leads on before that.
   */
  waysOn() {
    if (this.phase !== 'map') return [];
    if (this.graph.openObstacle(this.at, this.solved)) return [this.at];
    const { goal } = this.mission;
    const options = { solved: this.solved, open: this.openWays() };
    const first = this.graph.findPath(this.at, goal, options)?.[1];
    if (!first) return [];
    const x = this.graph.node(this.at).x;
    const others = this.graph
      .edgesOf(this.at)
      .map((e) => this.graph.other(e, this.at))
      .filter((id) => id !== first && this.graph.node(id).x > x)
      // It leads home without coming back through here.
      .filter((id) => id === goal || this.graph.findPath(id, goal, options)?.includes(this.at) === false);
    return [first, ...others];
  }

  /** Starts the run home. Returns the path, or null when the way is not free yet. */
  runHome() {
    if (this.phase !== 'map') return null;
    const path = this.wayHome();
    if (!path) return null;
    this.phase = 'home';
    return path;
  }

  /** Arrived at the goal. */
  arriveHome() {
    if (this.phase !== 'home') return false;
    this.at = this.mission.goal;
    this.phase = 'end';
    return true;
  }

  finish(solved) {
    const { task, mistakes, maxHelp, since, ms = null, traps = [], fastWrong = 0, early = 0 } = this.active;
    const seconds = since != null ? Math.round((this.now() - since) / 1000) : undefined;
    const result = {
      skill: task.skill,
      taskType: task.type,
      difficulty: task.difficulty,
      role: task.role,
      eased: task.eased,
      review: Boolean(task.review),
      solved,
      mistakes,
      maxHelp: solved ? maxHelp : Math.max(maxHelp, HELP.AVOID),
      seconds,
      obstacle: task.obstacle,
      guess: task.guess ?? 0,
    };
    if (task.key) result.key = task.key;
    if (ms != null) result.ms = ms;
    if (traps.length) result.traps = traps;
    if (task.open?.length) result.open = task.open;
    if (task.control?.length) result.control = task.control;
    if (task.trap) result.trap = task.trap;
    if (fastWrong) result.fastWrong = fastWrong;
    if (early) result.early = early;
    const route = this.firstRoute(task.id);
    if (route) result.route = route;
    this.results.push(result);
    this.onResult?.(result);
    // The magic machine counts besides, for its own skill (see machines/magic).
    if (task.machine)
      this.onResult?.({
        ...result,
        skill: 'transform',
        taskType: task.machine.kind,
        difficulty: task.machine.level,
        eased: false,
        review: false,
        guess: 0,
        key: undefined,
        count: false,
        traps: undefined,
        open: undefined,
        control: undefined,
        trap: undefined,
      });
    return result;
  }

  /**
   * The first task the child tries at a choice tells which way the child chose: 'short' (the
   * harder task on the short way) or 'detour' (the easier tasks on the long way). Returns that
   * for the first task of a choice, and null for every task after it.
   */
  firstRoute(taskId) {
    for (const ch of this.mission.choices ?? []) {
      const route = ch.short.taskId === taskId ? 'short' : ch.detour.taskIds.includes(taskId) ? 'detour' : null;
      if (!route || this.routes.has(ch.crossing)) continue;
      this.routes.set(ch.crossing, route);
      return route;
    }
    return null;
  }
}
