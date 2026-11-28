// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot, so the
// frame is what real play looks like and the same seed always gives the same
// frame. The end scene's autopilot plays all the way to the woods: it escapes.
import { FIELD, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, STAGES, STEP, TURKEY } from './config.js';
import {
  EVENT_OVER, KIND_CORN, KIND_FENCE, KIND_HAY, KIND_KNIFE_FALL, KIND_KNIFE_THROW, KIND_OVEN_VENT,
} from './world.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const KITCHEN_EXTRA_SECONDS = 4;
const END_LIMIT_SECONDS = 300;
const ESCAPE_TARGET = 1420;

/** The turkey's right edge, in world coordinates. */
function turkeyRight(state) {
  return state.turkey.x + TURKEY.width;
}

function scrollSpeed(state) {
  let speed = STAGES[state.stageIndex].speed;
  if (state.turkey.dashing) speed += TURKEY.dashSpeedBonus;
  return speed;
}

/** Seconds until a falling knife reaches the turkey's height, or Infinity. */
function fallingKnifeThreat(state, knife) {
  const speed = scrollSpeed(state);
  const landingX = knife.x;
  const overlap = landingX < turkeyRight(state) + 30 && landingX + knife.width > state.turkey.x - 30;
  if (!overlap) return Infinity;
  if (knife.t > 0) return knife.t + (FIELD.groundY - knife.y) / 900;
  return Math.max(0, (FIELD.groundY - knife.height - knife.y) / 900);
}

/**
 * One step's input from the autopilot: jump and dash are edges, hide is held.
 * Exported for the headless render sweep (test-render-sweep.mjs); the game
 * itself calls it through stageShot.
 * Priority: dash through a falling knife, jump the oven jet, jump fences,
 * duck under thrown knives, hide behind hay when the farmer is close, and
 * jump for arced corn when nothing threatens.
 */
export function autopilot(state) {
  const t = state.turkey;
  const speed = scrollSpeed(state);
  let jump = false;
  let dash = false;
  let hide = false;

  let nearestFence = null;
  let nearestVent = null;
  let thrown = null;
  let fallingThreat = Infinity;
  let baleNear = null;
  let baleHere = null;
  let arcCorn = null;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.kind === KIND_FENCE && item.x >= turkeyRight(state) - 20) {
      if (nearestFence === null || item.x < nearestFence.x) nearestFence = item;
    } else if (item.kind === KIND_OVEN_VENT && item.x >= turkeyRight(state) - 20) {
      if (nearestVent === null || item.x < nearestVent.x) nearestVent = item;
    } else if (item.kind === KIND_KNIFE_THROW && item.x > state.turkey.x - 80) {
      if (thrown === null || item.x < thrown.x) thrown = item;
    } else if (item.kind === KIND_KNIFE_FALL) {
      fallingThreat = Math.min(fallingThreat, fallingKnifeThreat(state, item));
    } else if (item.kind === KIND_HAY && item.x < turkeyRight(state) + 140 && item.x + item.width > state.turkey.x - 40) {
      if (baleNear === null || item.x < baleNear.x) baleNear = item;
      if (item.x < turkeyRight(state) && item.x + item.width > state.turkey.x) baleHere = item;
    } else if (item.kind === KIND_CORN && item.y < FIELD.groundY - 60 && item.x > turkeyRight(state) && item.x < turkeyRight(state) + 200) {
      if (arcCorn === null || item.x < arcCorn.x) arcCorn = item;
    }
  }

  // A falling knife about to land on the turkey: dash through it; if the
  // dash is spent and a hay bale is right here, duck behind it instead.
  if (fallingThreat < 0.45) {
    if (t.dashCooldown <= 0) dash = true;
    else if (baleHere !== null && t.onGround) hide = true;
  }
  // The oven jet: dashing through the flame is the way past — the dash is
  // timed so its invulnerability covers the flame's whole transit under the
  // turkey. A jump is the backup when the dash is spent, timed so the flame
  // passes under the turkey at the top of the arc.
  let ventJump = false;
  if (nearestVent !== null) {
    const d = nearestVent.x - turkeyRight(state);
    const flameNow = nearestVent.phase === 2;
    const flameSoon = nearestVent.phase === 1 && nearestVent.t <= 0.35;
    if (d < 40 && d > -60 && (flameNow || (nearestVent.phase === 1 && nearestVent.t <= 0.15)) && t.dashCooldown <= 0) {
      dash = true;
    } else if (d < 118 && (flameNow || flameSoon) && t.onGround) {
      ventJump = true;
    }
  }
  // Fences: jump late, so the turkey is still high when the fence passes
  // under it. The window moves with the scroll speed: the fence's front
  // must reach the turkey 0.07-0.34 s after takeoff.
  let fenceJump = false;
  if (nearestFence !== null) {
    const d = nearestFence.x - turkeyRight(state);
    if (d < speed * 0.3 - 70 && t.onGround) fenceJump = true;
  }
  // A thrown knife at chest height: duck under it — unless the turkey is
  // airborne or must jump a fence at the same moment, when dashing through
  // it is the answer instead.
  let thrownThreat = false;
  if (thrown !== null) {
    const d = thrown.x - turkeyRight(state);
    if (d < 340) {
      thrownThreat = true;
      if (!t.onGround || fenceJump) {
        if (t.dashCooldown <= 0) dash = true;
      } else if (t.onGround) {
        hide = true;
      }
    }
  }
  // Jumping through a knife's path: take the dash along, so the jump is
  // covered by its invulnerability.
  if ((fenceJump || ventJump) && t.dashCooldown <= 0
    && (fallingThreat < 0.7 || thrownThreat)) {
    dash = true;
  }
  if (fenceJump || ventJump) jump = true;
  // The farmer is close and a hay bale is at hand: duck behind it and let
  // him search while the trail goes cold. And when he is close with no bale
  // in sight, a dash buys back the gap — but never spend the dash when a
  // knife is about to need it.
  if (baleNear !== null && state.farmer.gap < 150 && t.onGround) hide = true;
  if (state.farmer.gap < 80 && t.dashCooldown <= 0 && t.onGround && !hide
    && fallingThreat > 0.8 && (nearestVent === null || nearestVent.x - turkeyRight(state) > 300)) {
    dash = true;
  }
  // Arced corn, when nothing else needs doing.
  if (arcCorn !== null && !jump && !dash && !hide && t.onGround) jump = true;
  return { jump, dash, hide };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * `world.step` takes pressed edges, so the loop turns the autopilot's held
 * jump/dash into edges.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { jumpPressed: false, dashPressed: false, hideHeld: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  let prevJump = false;
  let prevDash = false;
  const limit = name === 'play' ? PLAY_SECONDS : END_LIMIT_SECONDS;
  let kitchenSteps = 0;
  for (let i = 0; i < limit / STEP; i += 1) {
    const decision = autopilot(world.state);
    const events = world.step(STEP, {
      jumpPressed: decision.jump && !prevJump,
      dashPressed: decision.dash && !prevDash,
      hideHeld: decision.hide,
    }, false);
    prevJump = decision.jump;
    prevDash = decision.dash;
    if (events & EVENT_OVER) break;
    if (name === 'kitchen' && world.state.stageIndex === 2) {
      // A few more seconds into the kitchen, for a busy frame.
      kitchenSteps += 1;
      if (kitchenSteps >= KITCHEN_EXTRA_SECONDS / STEP) break;
    }
    if (name === 'end' && world.state.distance >= ESCAPE_TARGET) break;
  }
  const over = world.state.lives === 0 || world.state.escaped;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
