// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot (jump the
// fences and spikes in time, slide under the swinging pots, chase the corn), so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { ESCAPE_DISTANCE, FIELD, STEP, TURKEY } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED, KIND_KNIFE, KIND_POT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const KITCHEN_METRES = 1300;
const END_LIMIT_SECONDS = 600;

/** How far ahead, in pixels, the autopilot reads the next obstacle. */
const LOOKAHEAD = 420;
/**
 * When to jump, in pixels from the turkey's front to the obstacle's front. The jump is a
 * symmetric arc (about 0.42 s to its middle), so the right moment scales with speed and
 * with the obstacle's width: jump when the overlap of the two boxes would sit in the
 * middle of the jump. A fixed 80 px was right at walking speed and far too late while
 * sprinting — the turkey landed on the obstacle. (Proved by the debug run: the autopilot
 * died at 762 m, always mid-jump, always at sprint speed.)
 */
function jumpAt(state, obstacle) {
  const at = 0.42 * state.speed - (obstacle.width + TURKEY.width) / 2;
  return Math.max(50, Math.min(220, Math.round(at)));
}
/** Slide while a pot is this close ahead, and never jump into one. */
const POT_AT = 260;

/** The nearest obstacle in front of the turkey, or null (falling knives do not count yet). */
function nextObstacle(state) {
  let found = null;
  for (const item of state.obstacles) {
    if (!item.active || item.falling) continue;
    if (item.x + item.width < TURKEY.x) continue;
    if (item.x > TURKEY.x + LOOKAHEAD) continue;
    if (found === null || item.x < found.x) found = item;
  }
  return found;
}

/** The nearest pickup worth jumping for (a floating corn or a feather), or null. */
function nextTreat(state) {
  let found = null;
  for (const item of state.pickups) {
    if (!item.active) continue;
    if (item.y > FIELD.groundY - 100) continue;
    if (item.x < TURKEY.x || item.x > TURKEY.x + 300) continue;
    if (found === null || item.x < found.x) found = item;
  }
  return found;
}

/**
 * One step of autopilot: returns { jump, slide, sprint } for this frame. It jumps the
 * fences, spikes and oven jets, slides under the swinging pots, and chases floating corn.
 */
function autopilot(state) {
  const turkey = state.turkey;
  const obstacle = nextObstacle(state);
  let slide = false;
  let jump = false;
  let sprint = false;
  // A swinging pot anywhere close ahead forbids jumping outright: a jumping turkey runs
  // straight into it, so the only answer is to stay low and let it pass overhead.
  let potNear = false;
  for (const item of state.obstacles) {
    if (!item.active || item.kind !== KIND_POT) continue;
    if (item.x + item.width < TURKEY.x || item.x > TURKEY.x + POT_AT + TURKEY.width) continue;
    potNear = true;
    break;
  }
  if (potNear) slide = true;
  if (obstacle !== null) {
    const gap = obstacle.x - (TURKEY.x + TURKEY.width);
    if (obstacle.kind === KIND_POT) {
      if (gap < POT_AT) slide = true;
    } else if (!potNear && gap < jumpAt(state, obstacle) && turkey.height === 0) {
      jump = true;
    }
  }
  // A floating treat is worth a jump only on open ground at walking speed: leaping for
  // corn with an obstacle anywhere near lands the turkey on it, and at sprint speed even
  // an obstacle outside the lookahead closes the gap before the jump ends. (Proved by
  // the debug run: a treat jump at 495 px/s put the turkey in the air when the next hay
  // arrived, and it died at 818 m.)
  if (!jump && !slide && obstacle === null && state.speed <= 400) {
    const treat = nextTreat(state);
    if (treat !== null && treat.x - (TURKEY.x + TURKEY.width) < 120 && turkey.height === 0) jump = true;
  }
  // Sprint only on open ground: approaching an obstacle at sprint speed stretches the
  // jump past the next obstacle, so the turkey lands on it instead of over it. A knife
  // still falling from the sky counts as an obstacle for this: the turkey must not be
  // sprinting when it lands.
  let knifeFalling = false;
  for (const item of state.obstacles) {
    if (item.active && item.kind === KIND_KNIFE && item.falling && item.x < TURKEY.x + 800) {
      knifeFalling = true;
      break;
    }
  }
  if (!knifeFalling && (obstacle === null || obstacle.x - (TURKEY.x + TURKEY.width) > 600)) sprint = true;
  return { jump, slide, sprint };
}

/** Run the world forward with the autopilot until `stop` says so; returns the events seen. */
function playForward(world, stop) {
  let events = 0;
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const controls = autopilot(world.state);
    if (controls.jump) world.tryJump();
    events = world.step(STEP, controls.slide, controls.sprint, false);
    if (stop(world.state, events)) return events;
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) return events;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name is start) and
 * return the screen to draw over it, the end result and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playForward(world, (state, events) => state.elapsed >= PLAY_SECONDS);
    return { screen: SCREEN_PLAY, result: null, best: world.state.score };
  }
  if (name === 'kitchen') {
    playForward(world, (state) => state.distance >= KITCHEN_METRES + 120);
    return { screen: SCREEN_PLAY, result: null, best: world.state.score };
  }
  if (name === 'end') {
    const events = playForward(world, (state, ev) => Boolean(ev & EVENT_ESCAPED));
    const escaped = Boolean(events & EVENT_ESCAPED) || world.state.distance >= ESCAPE_DISTANCE;
    return { screen: SCREEN_OVER, result: escaped ? 'escaped' : 'caught', best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
  return { screen: SCREEN_TITLE, result: null, best: 0 };
}
