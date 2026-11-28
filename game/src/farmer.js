// The farmer: the chase behind the turkey, as a small state machine. He starts
// a fixed gap behind the turkey and closes it whenever the turkey stumbles or
// takes a hit; a dash or a good hiding spot opens it again. Three modes:
// chase (he runs after the turkey), search (the turkey is hidden behind hay:
// he stops, looks around, and loses the trail), corner (in the kitchen he
// knows the exits and closes in faster). At gap 0 he catches the turkey.

import { FARMER } from './config.js';

export const FARMER_MODE_CHASE = 'chase';
export const FARMER_MODE_SEARCH = 'search';
export const FARMER_MODE_CORNER = 'corner';

export const FARMER_CAUGHT = 1;
export const FARMER_SPOTTED = 2;

/** The gap below which the farmer is close enough to raise the alarm. */
export const SPOT_GAP = 120;

export function createFarmer() {
  return { gap: FARMER.startGap, mode: FARMER_MODE_CHASE, searchTimer: 0, spotted: false };
}

export function farmerReset(farmer) {
  farmer.gap = FARMER.startGap;
  farmer.mode = FARMER_MODE_CHASE;
  farmer.searchTimer = 0;
  farmer.spotted = false;
}

/** The turkey stumbled: the farmer gains ground. */
export function farmerGain(farmer, amount) {
  farmer.gap = Math.max(FARMER.caughtGap, farmer.gap - amount);
}

/** The turkey dashed away: the farmer loses ground. */
export function farmerLose(farmer, amount) {
  farmer.gap += amount;
}

/**
 * One fixed step. `hidden` is whether the turkey is ducked behind a hay bale
 * this step; `stageIndex` is 0, 1 or 2. Returns FARMER_CAUGHT when the gap
 * closes, FARMER_SPOTTED the first step the gap drops under SPOT_GAP.
 */
export function farmerStep(farmer, dt, hidden, stageIndex) {
  let events = 0;
  if (hidden) {
    if (farmer.mode !== FARMER_MODE_SEARCH) {
      farmer.mode = FARMER_MODE_SEARCH;
      farmer.searchTimer = FARMER.searchTime;
    }
    farmer.gap += FARMER.hideGainPerSecond * dt;
    farmer.searchTimer -= dt;
    if (farmer.searchTimer <= 0) farmer.mode = stageIndex === 2 ? FARMER_MODE_CORNER : FARMER_MODE_CHASE;
  } else {
    farmer.mode = stageIndex === 2 ? FARMER_MODE_CORNER : FARMER_MODE_CHASE;
    const close = farmer.mode === FARMER_MODE_CORNER
      ? FARMER.cornerExtraPerSecond
      : FARMER.chaseClosePerSecond[stageIndex];
    farmer.gap -= close * dt;
  }
  if (farmer.gap <= FARMER.caughtGap) {
    farmer.gap = FARMER.caughtGap;
    events |= FARMER_CAUGHT;
  }
  if (!farmer.spotted && farmer.gap <= SPOT_GAP) {
    farmer.spotted = true;
    events |= FARMER_SPOTTED;
  } else if (farmer.spotted && farmer.gap > SPOT_GAP + 60) {
    farmer.spotted = false;
  }
  return events;
}
