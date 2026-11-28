// The game's rules and state, with no drawing and no browser in it: the turkey's
// physics, the farmer's gap, spawning, collisions, score, lives, stages and the
// escape. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (sounds, screens) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import {
  CORN, ESCAPE_DISTANCE, FARMER, FENCE, FIELD, GOLDEN_CORN, HAY, KNIFE_FALL,
  KNIFE_THROW, LIVES, MAX_LIVES, OVEN_VENT, PICKUP, POOL_SIZE, PX_PER_METRE,
  STAGES, TURKEY, TURKEY_X,
} from './config.js';
import { farmerGain, farmerLose, farmerReset, farmerStep, FARMER_CAUGHT, FARMER_SPOTTED } from './farmer.js';

export const KIND_FENCE = 0;
export const KIND_HAY = 1;
export const KIND_KNIFE_FALL = 2;
export const KIND_KNIFE_THROW = 3;
export const KIND_OVEN_VENT = 4;
export const KIND_CORN = 5;
export const KIND_GOLDEN = 6;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_GOLDEN = 4;
export const EVENT_STUMBLE = 8;
export const EVENT_CAUGHT = 16;
export const EVENT_OVER = 32;
export const EVENT_ESCAPED = 64;
export const EVENT_STAGE = 128;
export const EVENT_SPOTTED = 256;
export const EVENT_WHOOSH = 512;
export const EVENT_FLAME = 1024;
export const EVENT_HIDE = 2048;

function overlaps(ax, ay, aw, ah, b) {
  return ax < b.x + b.width && ax + aw > b.x && ay < b.y + b.height && ay + ah > b.y;
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY_X, y: FIELD.groundY, vy: 0, onGround: true,
    ducking: false, hidden: false, hiddenBale: null,
    dashing: false, dashTimer: 0, dashCooldown: 0,
    invulnerable: 0, stumbleTimer: 0, runCycle: 0,
  };
  const farmer = { gap: FARMER.startGap, mode: 'chase', searchTimer: 0, spotted: false };
  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, t: 0, phase: 0, passed: false, used: false });
  }
  const state = {
    turkey, farmer, items,
    score: 0, distance: 0, lives: LIVES, stageIndex: 0,
    elapsed: 0, over: false, escaped: false, cause: '',
    spawnTimer: 1.2, cornTimer: 0, cornAccumulator: 0, scoreAccumulator: 0,
  };

  function reset() {
    turkey.y = FIELD.groundY;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.ducking = false;
    turkey.hidden = false;
    turkey.hiddenBale = null;
    turkey.dashing = false;
    turkey.dashTimer = 0;
    turkey.dashCooldown = 0;
    turkey.invulnerable = 0;
    turkey.stumbleTimer = 0;
    turkey.runCycle = 0;
    farmerReset(farmer);
    for (const item of items) {
      item.active = false;
      item.phase = 0;
      item.passed = false;
      item.used = false;
    }
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.stageIndex = 0;
    state.elapsed = 0;
    state.over = false;
    state.escaped = false;
    state.cause = '';
    state.spawnTimer = 1.2;
    state.cornTimer = 0;
    state.cornAccumulator = 0;
    state.scoreAccumulator = 0;
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) if (!items[i].active) return items[i];
    return null;
  }

  function spawn(kind, x, y, width, height) {
    const item = freeItem();
    if (item === null) return null;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.width = width;
    item.height = height;
    item.t = 0;
    item.phase = 0;
    item.passed = false;
    item.used = false;
    return item;
  }

  function stage() {
    return STAGES[state.stageIndex];
  }

  /** One hazard pattern at the right edge, chosen for the current stage. */
  function spawnPattern() {
    const s = stage();
    const roll = random();
    const at = FIELD.width + 40;
    if (state.stageIndex === 2 && roll < 0.24) {
      // The oven vent: a floor grate that cycles telegraph -> flame -> rest.
      const vent = spawn(KIND_OVEN_VENT, at, FIELD.groundY - OVEN_VENT.height, OVEN_VENT.width, OVEN_VENT.height);
      if (vent !== null) {
        vent.phase = 0; // idle until it nears the turkey, then it starts cycling
        vent.t = OVEN_VENT.telegraph;
      }
      return;
    }
    if (roll < 0.24 + s.knifeChance) {
      // A falling carving knife: telegraphs its landing spot, then drops.
      const x = TURKEY_X + 120 + random() * (FIELD.width - TURKEY_X - 240);
      const knife = spawn(KIND_KNIFE_FALL, x, -KNIFE_FALL.height, KNIFE_FALL.width, KNIFE_FALL.height);
      if (knife !== null) knife.t = KNIFE_FALL.telegraph;
      return;
    }
    if (roll < 0.24 + s.knifeChance + s.thrownChance) {
      // A knife thrown from the right, at standing chest height.
      const knife = spawn(KIND_KNIFE_THROW, at, FIELD.groundY - 78, KNIFE_THROW.width, KNIFE_THROW.height);
      if (knife !== null) knife.t = 0;
      return;
    }
    if (roll < 0.24 + s.knifeChance + s.thrownChance + 0.22) {
      // A hay bale to hide behind, sometimes with corn stashed behind it.
      spawn(KIND_HAY, at, FIELD.groundY - HAY.height, HAY.width, HAY.height);
      if (random() < 0.6) spawn(KIND_CORN, at + HAY.width + 30, FIELD.groundY - CORN.size, CORN.size, CORN.size);
      return;
    }
    // Fences to jump: one, or two close together in the later stages. The
    // pair is spaced so a jump lands between them and the next jump clears it.
    spawn(KIND_FENCE, at, FIELD.groundY - FENCE.height, FENCE.width, FENCE.height);
    if (state.stageIndex > 0 && random() < 0.35) {
      spawn(KIND_FENCE, at + FENCE.width + 280, FIELD.groundY - FENCE.height, FENCE.width, FENCE.height);
    }
  }

  function spawnCornPickup() {
    const at = FIELD.width + 40;
    if (random() < PICKUP.goldenChance) {
      spawn(KIND_GOLDEN, at, FIELD.groundY - GOLDEN_CORN.size, GOLDEN_CORN.size, GOLDEN_CORN.size);
      return;
    }
    // A little row of corn, sometimes arced so a jump gathers it all.
    const arc = random() < 0.4;
    const count = 3 + Math.floor(random() * 2);
    for (let i = 0; i < count; i += 1) {
      const x = at + i * 44;
      const y = arc
        ? FIELD.groundY - CORN.size - Math.sin((i / (count - 1)) * Math.PI) * 110
        : FIELD.groundY - CORN.size;
      spawn(KIND_CORN, x, y, CORN.size, CORN.size);
    }
  }

  function loseLife(events, cause) {
    state.lives -= 1;
    turkey.invulnerable = TURKEY.invulnerable;
    farmerGain(farmer, FARMER.hitGain);
    if (state.lives <= 0) {
      state.over = true;
      state.cause = cause;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `input` is { jumpPressed, dashPressed, hideHeld }.
   * With `harmless` set (the title screen's backdrop) things move but nothing
   * touches the turkey, nothing scores and the farmer waits.
   */
  function step(dt, input, harmless) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;

    // The stage follows the distance; crossing into a new one is an event.
    const nextStage = state.distance >= STAGES[2].start ? 2 : state.distance >= STAGES[1].start ? 1 : 0;
    if (nextStage !== state.stageIndex) {
      state.stageIndex = nextStage;
      events |= EVENT_STAGE;
    }
    const s = stage();

    // --- the turkey ---
    if (input.jumpPressed && turkey.onGround && !turkey.hidden) {
      turkey.vy = TURKEY.jumpVelocity;
      turkey.onGround = false;
      turkey.ducking = false;
    }
    if (input.dashPressed && turkey.dashCooldown <= 0 && !turkey.hidden) {
      turkey.dashing = true;
      turkey.dashTimer = TURKEY.dashTime;
      turkey.dashCooldown = TURKEY.dashCooldown;
      turkey.invulnerable = Math.max(turkey.invulnerable, TURKEY.dashInvulnerable);
      farmerLose(farmer, FARMER.dashGain);
    }
    if (turkey.dashTimer > 0) {
      turkey.dashTimer -= dt;
      if (turkey.dashTimer <= 0) turkey.dashing = false;
    }
    if (turkey.dashCooldown > 0) turkey.dashCooldown -= dt;
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    if (turkey.stumbleTimer > 0) turkey.stumbleTimer -= dt;

    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= FIELD.groundY) {
      turkey.y = FIELD.groundY;
      turkey.vy = 0;
      turkey.onGround = true;
    }

    // Ducking: held and on the ground. Hidden needs a hay bale overlapping.
    const wasHidden = turkey.hidden;
    turkey.ducking = input.hideHeld && turkey.onGround && !turkey.hidden;
    let bale = null;
    if (turkey.ducking) {
      for (const item of items) {
        if (item.active && item.kind === KIND_HAY && !item.used
          && item.x < turkey.x + TURKEY.width && item.x + item.width > turkey.x) {
          bale = item;
          break;
        }
      }
    }
    if (bale !== null && !turkey.hidden) {
      turkey.hidden = true;
      turkey.hiddenBale = bale;
      bale.used = true;
      events |= EVENT_HIDE;
    }
    if (turkey.hidden && wasHidden) {
      // Hiding freezes the world while the farmer searches; when his search
      // ends the turkey pops back out and has to run. (The guard is wasHidden:
      // the farmer only starts searching at the end of this step.)
      if (farmer.mode !== 'search') {
        turkey.hidden = false;
        turkey.hiddenBale = null;
      }
    }

    // --- scroll, distance and score ---
    let speed = s.speed;
    if (turkey.dashing) speed += TURKEY.dashSpeedBonus;
    if (turkey.stumbleTimer > 0) speed *= 0.45;
    if (turkey.hidden) speed = 0;
    const metres = (speed * dt) / PX_PER_METRE;
    state.distance += metres;
    if (!harmless) {
      state.scoreAccumulator += metres;
      if (state.scoreAccumulator >= 1) {
        const whole = Math.floor(state.scoreAccumulator);
        state.score += whole;
        state.scoreAccumulator -= whole;
      }
    }
    if (turkey.onGround && !turkey.hidden) turkey.runCycle += speed * dt;

    // --- the farmer ---
    if (!harmless) {
      const farmerEvents = farmerStep(farmer, dt, turkey.hidden, state.stageIndex);
      if (farmerEvents & FARMER_SPOTTED) events |= EVENT_SPOTTED;
      if (farmerEvents & FARMER_CAUGHT) {
        events |= EVENT_CAUGHT;
        farmer.gap = FARMER.startGap * 0.75;
        farmer.spotted = false;
        if (state.lives > 1) {
          state.lives -= 1;
          turkey.invulnerable = TURKEY.invulnerable;
          events |= EVENT_HIT;
        } else {
          state.lives = 0;
          state.over = true;
          state.cause = 'caught';
          events |= EVENT_HIT | EVENT_OVER;
        }
      }
    }

    // --- spawning ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPattern();
      state.spawnTimer = s.spawnGap * (0.85 + random() * 0.3);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornPickup();
      state.cornTimer = PICKUP.cornEveryMetres / ((s.speed / PX_PER_METRE) * 0.9);
    }

    // --- entities ---
    const height = turkey.ducking || turkey.hidden ? TURKEY.duckHeight : TURKEY.height;
    const top = turkey.y - height;
    for (const item of items) {
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE_FALL) {
        if (item.t > 0) {
          item.t -= dt;
          item.x -= speed * dt;
        } else {
          item.y += KNIFE_FALL.fallSpeed * dt;
          item.x -= speed * dt;
          if (item.y >= FIELD.groundY - item.height) {
            item.y = FIELD.groundY - item.height;
            item.t = -1; // stuck in the ground, briefly
          }
        }
        if (item.t === -1) {
          item.t = -2;
        } else if (item.t === -2) {
          item.active = false;
          continue;
        }
      } else if (item.kind === KIND_KNIFE_THROW) {
        item.x -= (speed + KNIFE_THROW.speed) * dt;
        if (item.x + item.width < -60) {
          item.active = false;
          continue;
        }
      } else if (item.kind === KIND_OVEN_VENT) {
        item.x -= speed * dt;
        // Phase 0: idle until it nears the turkey. 1: telegraph (steam).
        // 2: flame. 3: rest, then back to telegraph.
        if (item.phase === 0) {
          if (item.x < 900) {
            item.phase = 1;
            item.t = OVEN_VENT.telegraph;
          }
        } else if (item.phase === 1) {
          item.t -= dt;
          if (item.t <= 0) {
            item.phase = 2;
            item.t = -OVEN_VENT.flameTime;
            events |= EVENT_FLAME;
          }
        } else if (item.phase === 2) {
          item.t += dt;
          if (item.t >= 0) {
            item.phase = 3;
            item.t = 0.9;
          }
        } else {
          item.t -= dt;
          if (item.t <= 0) {
            item.phase = 1;
            item.t = OVEN_VENT.telegraph;
          }
        }
      } else {
        item.x -= speed * dt;
      }
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (harmless || turkey.hidden) continue;

      if (item.kind === KIND_FENCE) {
        if (!item.passed && overlaps(turkey.x + 14, top + 10, TURKEY.width - 28, height - 10, item)) {
          item.passed = true;
          turkey.stumbleTimer = FENCE.stumbleSlow;
          farmerGain(farmer, FARMER.stumbleGain);
          events |= EVENT_STUMBLE;
        }
      } else if (item.kind === KIND_CORN) {
        if (overlaps(turkey.x, top, TURKEY.width, height, item)) {
          item.active = false;
          state.score += CORN.points;
          events |= EVENT_CORN;
        }
      } else if (item.kind === KIND_GOLDEN) {
        if (overlaps(turkey.x, top, TURKEY.width, height, item)) {
          item.active = false;
          if (state.lives < MAX_LIVES) {
            state.lives += 1;
            events |= EVENT_GOLDEN;
          } else {
            state.score += GOLDEN_CORN.points;
            events |= EVENT_CORN;
          }
        }
      } else if (item.kind === KIND_KNIFE_FALL) {
        // Only while it is falling (t is a small negative just past zero);
        // a knife stuck in the ground (t = -1, -2) is harmless.
        if (item.t > -0.5 && overlaps(turkey.x + 14, top + 6, TURKEY.width - 28, height - 6, item)
          && turkey.invulnerable === 0) {
          item.active = false;
          events = loseLife(events, 'knife');
          if (state.over) return events;
        }
      } else if (item.kind === KIND_KNIFE_THROW) {
        // A ducking turkey is low enough for a thrown knife to pass overhead.
        if (!turkey.ducking && overlaps(turkey.x + 14, top + 6, TURKEY.width - 28, height - 6, item)
          && turkey.invulnerable === 0) {
          item.active = false;
          events = loseLife(events, 'knife');
          if (state.over) return events;
        }
      } else if (item.kind === KIND_OVEN_VENT) {
        if (item.phase === 2) {
          // The flame column: dashing through it is the way past; a jump
          // timed over it works too, while the flame is up.
          const flame = { x: item.x + 15, y: FIELD.groundY - OVEN_VENT.flameHeight, width: item.width - 30, height: OVEN_VENT.flameHeight };
          if (overlaps(turkey.x + 14, top + 6, TURKEY.width - 28, height - 6, flame) && turkey.invulnerable === 0) {
            events = loseLife(events, 'oven');
            if (state.over) return events;
          }
        }
      }
    }

    // Thrown-knife whoosh cue: a fresh thrown knife just appeared (once each).
    for (const item of items) {
      if (item.active && item.kind === KIND_KNIFE_THROW && item.t === 0 && item.x > FIELD.width - 10) {
        item.t = 1;
        events |= EVENT_WHOOSH;
        break;
      }
    }

    // --- the escape ---
    if (!harmless && state.distance >= ESCAPE_DISTANCE) {
      state.over = true;
      state.escaped = true;
      state.cause = 'escaped';
      events |= EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
