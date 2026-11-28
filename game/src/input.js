// Keyboard and pointer input. Held keys give the turkey's move (jump held, dash
// held, hide held); one-shot presses (start or restart, pause, mute) are queued as
// bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. The on-screen buttons are canvas-drawn rectangles
// the renderer reports; pointer presses inside one act exactly like the key.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const HIDE_KEYS = new Set(['ArrowDown', 'KeyS']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

/**
 * `buttons` is a live object the renderer fills each frame:
 * { jump: {x,y,w,h}, dash: {...}, hide: {...}, pause: {...}, mute: {...} }
 * in logical 1280x720 coordinates; the input maps pointer positions into it.
 */
export function createInput(canvas, buttons) {
  let jumpHeld = false;
  let dashHeld = false;
  let hideHeld = false;
  let actions = 0;
  let pointerJump = false;
  let pointerDash = false;
  let pointerHide = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function inside(point, box) {
    return box !== undefined && point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP_KEYS.has(event.code)) jumpHeld = true;
    else if (DASH_KEYS.has(event.code)) dashHeld = true;
    else if (HIDE_KEYS.has(event.code)) hideHeld = true;
    else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (JUMP_KEYS.has(event.code)) jumpHeld = false;
    else if (DASH_KEYS.has(event.code)) dashHeld = false;
    else if (HIDE_KEYS.has(event.code)) hideHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    jumpHeld = false;
    dashHeld = false;
    hideHeld = false;
    pointerJump = false;
    pointerDash = false;
    pointerHide = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    if (inside(point, buttons.jump)) pointerJump = true;
    else if (inside(point, buttons.dash)) pointerDash = true;
    else if (inside(point, buttons.hide)) pointerHide = true;
    else if (inside(point, buttons.pause)) actions |= ACTION_PAUSE;
    else if (inside(point, buttons.mute)) actions |= ACTION_MUTE;
    else actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => {
    pointerJump = false;
    pointerDash = false;
    pointerHide = false;
  });
  canvas.addEventListener('pointercancel', () => {
    pointerJump = false;
    pointerDash = false;
    pointerHide = false;
  });

  return {
    /** True while jump is held (keyboard or the JUMP button). */
    jump() {
      return jumpHeld || pointerJump;
    },
    /** True while dash is held (keyboard or the DASH button). */
    dash() {
      return dashHeld || pointerDash;
    },
    /** True while hide is held (keyboard or the HIDE button). */
    hide() {
      return hideHeld || pointerHide;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
