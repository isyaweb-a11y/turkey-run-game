// The game's rules and state, with no drawing and no browser in it: the turkey, the farmer
// chasing from the left, the obstacles and pickups, the three stages, spawning, collisions,
// score, lives and distance. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound. Nothing
// here allocates after createWorld returns.
import {
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  LIVES,
  OBSTACLE,
  PICKUP,
  POOL_SIZE,
  RUN,
  STAGES,
  TURKEY,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_PUMPKIN = 1;
export const KIND_HAY = 2;
export const KIND_CRATE = 3;
export const KIND_KNIFE = 4;
export const KIND_FLAME = 5;
export const KIND_POT = 6;
export const KIND_CORN = 10;
export const KIND_FEATHER = 11;
export const KIND_PIE = 12;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_CAUGHT = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_ALARM = 32;
export const EVENT_STAGE = 64;
export const EVENT_PIE = 128;

const KIND_DEFS = [
  { key: 'fence', ...OBSTACLE.fence },
  { key: 'pumpkin', ...OBSTACLE.pumpkin },
  { key: 'hay', ...OBSTACLE.hay },
  { key: 'crate', ...OBSTACLE.crate },
  { key: 'knife', ...OBSTACLE.knife },
  { key: 'flame', ...OBSTACLE.flame },
  { key: 'pot', ...OBSTACLE.pot },
];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The turkey's box: shorter while sliding, and it never counts a hit while invulnerable. */
function turkeyBox(turkey) {
  const height = turkey.sliding > 0 ? 28 : TURKEY.height;
  return { x: TURKEY.x, y: FIELD.groundY - turkey.height - height, width: TURKEY.width, height };
}

export function createWorld(random) {
  const turkey = { height: 0, vy: 0, sliding: 0, invulnerable: 0, runPhase: 0 };
  const obstacles = [];
  const pickups = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, phase: 0, counted: false });
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, size: 0, bob: 0 });
  }
  const state = {
    turkey,
    obstacles,
    pickups,
    score: 0,
    lives: LIVES,
    distance: 0,
    stage: 0,
    gap: FARMER.startGap,
    elapsed: 0,
    boost: 0,
    speed: RUN.baseSpeed,
    alarmed: false,
    obstacleTimer: 0,
    pickupTimer: 0,
  };

  function reset() {
    turkey.height = 0;
    turkey.vy = 0;
    turkey.sliding = 0;
    turkey.invulnerable = 0;
    turkey.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.stage = 0;
    state.gap = FARMER.startGap;
    state.elapsed = 0;
    state.boost = 0;
    state.speed = RUN.baseSpeed;
    state.alarmed = false;
    state.obstacleTimer = OBSTACLE.interval;
    state.pickupTimer = PICKUP.interval;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) if (!obstacles[index].active) return obstacles[index];
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) if (!pickups[index].active) return pickups[index];
    return null;
  }

  function stageDef() {
    return STAGES[state.stage];
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return;
    const kinds = stageDef().obstacles;
    const key = kinds[Math.floor(random() * kinds.length)];
    const kind = KIND_DEFS.findIndex((def) => def.key === key);
    const def = KIND_DEFS[kind];
    item.active = true;
    item.kind = kind;
    item.counted = false;
    item.phase = random() * 10;
    if (kind === KIND_KNIFE) {
      // A carving knife thrown ahead: it falls from the sky and sticks in the ground as a
      // spike to jump. It spawns at the right edge like every other obstacle and falls
      // while it scrolls, so it lands far ahead of the turkey with time to see it — never
      // on top of the turkey, and never right behind the obstacle before it.
      item.width = def.width;
      item.height = def.height;
      item.x = FIELD.width + 40;
      item.y = -item.height;
      item.falling = true;
    } else if (kind === KIND_FLAME) {
      item.width = def.width;
      item.height = 12;
      item.x = FIELD.width + 40;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_POT) {
      // The pot hangs low on its hook: a standing turkey's head hits it, a sliding turkey
      // ducks under it, and a jumping turkey runs straight into it. Never jump under a pot.
      item.width = def.width;
      item.height = def.height;
      item.x = FIELD.width + 40;
      item.y = FIELD.groundY - 84;
      item.anchorX = item.x;
    } else {
      item.width = def.width;
      item.height = def.height;
      item.x = FIELD.width + 40;
      item.y = FIELD.groundY - item.height;
    }
  }

  function spawnPickup() {
    const item = freePickup();
    if (item === null) return;
    const kinds = stageDef().pickups;
    const key = kinds[Math.floor(random() * kinds.length)];
    item.active = true;
    item.kind = key === 'feather' ? KIND_FEATHER : key === 'pie' ? KIND_PIE : KIND_CORN;
    const def = item.kind === KIND_FEATHER ? PICKUP.feather : item.kind === KIND_PIE ? PICKUP.pie : PICKUP.corn;
    item.size = def.size;
    item.bob = random() * 6.28;
    // Corn sits on the ground or floats at jump height; feathers and pie float or sit low.
    const floating = item.kind !== KIND_CORN || random() < 0.45;
    item.x = FIELD.width + 40;
    item.y = floating ? FIELD.groundY - 130 - random() * 40 : FIELD.groundY - item.size;
  }

  function obstacleInterval() {
    return Math.max(OBSTACLE.minInterval, OBSTACLE.interval * OBSTACLE.intervalScale ** state.stage);
  }

  function scrollSpeed(sprint) {
    // Capped: a feather boost on top of a sprint would stretch the jump past the next
    // obstacle, so the two never stack above this.
    return Math.min(
      540,
      RUN.baseSpeed + RUN.speedPerStage * state.stage + (sprint ? RUN.sprintBonus : 0) + (state.boost > 0 ? 120 : 0),
    );
  }

  /** Try to jump; returns true when the turkey leaves the ground. */
  function tryJump() {
    if (turkey.height !== 0) return false;
    // A jump cancels a slide: a turkey that has just ducked under a pot can still leap the
    // fence right behind it, instead of running into it while it straightens up.
    turkey.vy = TURKEY.jumpSpeed;
    turkey.sliding = 0;
    return true;
  }

  function stumble(events) {
    state.lives -= 1;
    turkey.invulnerable = TURKEY.invulnerable;
    state.gap = Math.max(FARMER.catchGap, state.gap - FARMER.stumbleCost);
    if (state.lives <= 0) return events | EVENT_CAUGHT;
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `slide` and `sprint` are the held keys. With `harmless` set (the title
   * screen's backdrop) the world scrolls and the turkey hops on its own, but nothing touches
   * the player and nothing scores.
   */
  function step(dt, slide, sprint, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.speed = scrollSpeed(sprint);
    if (state.boost > 0) state.boost = Math.max(0, state.boost - dt);

    // The stage follows the distance; crossing into a new one is an event the game announces.
    const nextStage = STAGES.reduce((found, stageDef, index) => (state.distance >= stageDef.from ? index : found), 0);
    if (nextStage !== state.stage) {
      state.stage = nextStage;
      events |= EVENT_STAGE;
    }
    state.distance += state.speed * RUN.metresPerPixel * dt;
    if (state.distance >= ESCAPE_DISTANCE) {
      state.distance = ESCAPE_DISTANCE;
      return events | EVENT_ESCAPED;
    }

    // The farmer is relentless: he closes in slowly, faster while the turkey slides low, and
    // loses ground while the turkey sprints. Corn and feathers buy room when they are eaten.
    if (!harmless) {
      state.gap -= 1.2 * dt;
      if (slide) state.gap -= FARMER.slideGain * dt;
      if (sprint) state.gap += 10 * dt;
      state.gap = Math.min(FARMER.maxGap, state.gap);
      if (state.gap < 60 && !state.alarmed) {
        state.alarmed = true;
        events |= EVENT_ALARM;
      } else if (state.gap > 90) state.alarmed = false;
      if (state.gap <= FARMER.catchGap) return events | EVENT_CAUGHT;
    }

    // The turkey's own vertical motion and slide timer.
    // Holding slide keeps the turkey low for as long as it is held (a slide used to last a
    // fixed 0.45 s even while the key was held, so the turkey stood up under the pot it
    // was ducking — the autopilot died on that twice in the kitchen). Releasing it lets
    // the low stance run out over one slide's time; a jump cancels it at once.
    if (slide && turkey.height === 0) turkey.sliding = TURKEY.slideTime;
    else if (turkey.sliding > 0) turkey.sliding = Math.max(0, turkey.sliding - dt);
    if (turkey.height > 0 || turkey.vy > 0) {
      turkey.height += turkey.vy * dt;
      turkey.vy -= TURKEY.gravity * dt;
      if (turkey.height <= 0) {
        turkey.height = 0;
        turkey.vy = 0;
      }
    }
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    turkey.runPhase += dt * (state.speed / 40);

    // Title-screen backdrop: the turkey hops over whatever comes, all by itself.
    if (harmless) {
      for (const item of obstacles) {
        if (item.active && item.x - TURKEY.x < 150 && item.x > TURKEY.x && item.kind !== KIND_POT) tryJump();
      }
    }

    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      // Keep obstacles at least 520 px apart on screen, not just a fixed time apart: the
      // jump's travel grows with speed, so a time-only interval lets a later obstacle sit
      // inside the landing zone of a jump taken at full speed (a feather boost).
      const minSpacingSeconds = 520 / state.speed;
      state.obstacleTimer += Math.max(obstacleInterval(), minSpacingSeconds) * (0.95 + random() * 0.2);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer += PICKUP.interval + random() * PICKUP.intervalJitter;
    }

    const box = turkeyBox(turkey);
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE && item.falling) {
        // Falls while it scrolls, so it lands where the turkey can see it coming.
        item.y += OBSTACLE.knife.fallSpeed * dt;
        item.x -= state.speed * dt;
        item.anchorX = item.x;
        if (item.y >= FIELD.groundY - item.height) {
          item.y = FIELD.groundY - item.height;
          item.falling = false;
        }
        continue;
      }
      if (item.kind === KIND_FLAME) {
        // The oven vent breathes: a jet of flame, then embers, then a jet again. When the
        // jet is off the vent is a flat grate with no height, so the turkey runs over it.
        const cycle = (state.elapsed + item.phase) % (OBSTACLE.flame.onTime + OBSTACLE.flame.offTime);
        const on = cycle < OBSTACLE.flame.onTime;
        item.height = on ? 85 : 0;
        item.y = FIELD.groundY - item.height;
      }
      if (item.kind === KIND_POT) {
        // The pot swings on its hook while its anchor scrolls left with the world.
        item.anchorX -= state.speed * dt;
        item.x = item.anchorX + Math.sin((state.elapsed + item.phase) * 2.2) * OBSTACLE.pot.swing;
      } else {
        item.x -= state.speed * dt;
        item.anchorX = item.x;
      }
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      // Cleared it: a couple of points for the dodge, once per obstacle.
      if (!item.counted && item.x + item.width < TURKEY.x && !harmless) {
        item.counted = true;
        state.score += 2;
      }
      // A vent with its flame off has no height and cannot hit anyone.
      if (item.height <= 0) continue;
      if (harmless || !overlaps(item, box)) continue;
      if (turkey.invulnerable > 0) {
        item.active = false;
        continue;
      }
      item.active = false;
      events = stumble(events);
      if (events & EVENT_CAUGHT) return events;
    }

    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= state.speed * dt;
      item.bob += dt * 4;
      if (item.x + item.size < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const pickupBox = { x: item.x - 6, y: item.y - 6 + Math.sin(item.bob) * 4, width: item.size + 12, height: item.size + 12 };
      if (!overlaps(pickupBox, box)) continue;
      item.active = false;
      if (item.kind === KIND_CORN) {
        state.score += PICKUP.corn.points;
        state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.cornRoom);
        events |= EVENT_CORN;
      } else if (item.kind === KIND_FEATHER) {
        state.score += PICKUP.feather.points;
        state.boost = PICKUP.feather.boostTime;
        state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.featherRoom);
        events |= EVENT_FEATHER;
      } else {
        if (state.lives < LIVES) state.lives += 1;
        else state.score += PICKUP.pie.points;
        events |= EVENT_PIE;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, tryJump };
}
