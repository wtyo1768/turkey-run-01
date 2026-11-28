// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every shape is drawn here in canvas code (autumn
// palette, comic timing): the turkey, the farmer, fences, hay bales, knives,
// the oven, corn — no image files, no copied art.
import {
  CORN, FIELD, FONT, FARMER, GOLDEN_CORN, KNIFE_FALL, LIVES, OVEN_VENT,
  PALETTE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, STAGES,
  TURKEY, TURKEY_X,
} from './config.js';
import {
  FARMER_MODE_CORNER, FARMER_MODE_SEARCH,
} from './farmer.js';
import {
  KIND_CORN, KIND_FENCE, KIND_GOLDEN, KIND_HAY, KIND_KNIFE_FALL,
  KIND_KNIFE_THROW, KIND_OVEN_VENT,
} from './world.js';

/** On-screen buttons, in logical coordinates; input.js reads these each frame. */
export const buttons = {
  jump: { x: 0, y: 0, w: 0, h: 0 },
  dash: { x: 0, y: 0, w: 0, h: 0 },
  hide: { x: 0, y: 0, w: 0, h: 0 },
  pause: { x: 0, y: 0, w: 0, h: 0 },
  mute: { x: 0, y: 0, w: 0, h: 0 },
};

const HEART = { size: 30, gap: 10 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const finalDistLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '') {
    const key = `${weight}|${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ---------- background ----------

  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun with rays.
    const sunX = 1080;
    const sunY = 96;
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 52, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.sun;
    context.lineWidth = 6;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      context.beginPath();
      context.moveTo(sunX + Math.cos(a) * 64, sunY + Math.sin(a) * 64);
      context.lineTo(sunX + Math.cos(a) * 82, sunY + Math.sin(a) * 82);
      context.stroke();
    }
    // Clouds drift with the distance, slowly.
    context.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 5; i += 1) {
      const cx = (((i * 317 + 140) - state.distance * 6) % 1500 + 1500) % 1500 - 110;
      const cy = 60 + (i % 3) * 56;
      context.beginPath();
      context.ellipse(cx, cy, 74, 22, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 52, 18, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFarmyardBackdrop(state) {
    // Rolling hills and a red barn on the horizon.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 560);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, 540 + Math.sin((x + state.distance * 12) * 0.004) * 26);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    const barnX = 980 - ((state.distance * 30) % 1600);
    context.fillStyle = PALETTE.barnWall;
    context.fillRect(barnX, 420, 170, 140);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(barnX - 12, 420);
    context.lineTo(barnX + 85, 350);
    context.lineTo(barnX + 182, 420);
    context.closePath();
    context.fill();
    context.fillStyle = '#f7e8c8';
    context.fillRect(barnX + 66, 470, 38, 90);
    // Fence line along the field.
    context.fillStyle = PALETTE.fenceDark;
    for (let x = -((state.distance * 40) % 120); x < FIELD.width; x += 120) {
      context.fillRect(x, 560, 8, 60);
    }
    context.fillRect(0, 566, FIELD.width, 6);
    context.fillRect(0, 590, FIELD.width, 6);
  }

  function drawBarnBackdrop() {
    context.fillStyle = PALETTE.barnWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.barnWood;
    for (let x = 0; x < FIELD.width; x += 128) context.fillRect(x, 0, 10, FIELD.groundY);
    for (let y = 0; y < FIELD.groundY; y += 128) context.fillRect(0, y, FIELD.width, 10);
    // A hayloft window with warm light.
    context.fillStyle = '#ffe9a8';
    roundRect(150, 90, 180, 130, 12);
    context.fill();
    context.strokeStyle = PALETTE.barnWood;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(240, 90);
    context.lineTo(240, 220);
    context.moveTo(150, 155);
    context.lineTo(330, 155);
    context.stroke();
    // Hanging lanterns.
    for (const lx of [560, 860, 1140]) {
      context.strokeStyle = '#2e1c0e';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, 0);
      context.lineTo(lx, 70);
      context.stroke();
      context.fillStyle = '#ffb52e';
      roundRect(lx - 18, 70, 36, 44, 8);
      context.fill();
    }
  }

  function drawKitchenBackdrop() {
    context.fillStyle = PALETTE.kitchenWall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = PALETTE.kitchenTile;
    for (let y = 0; y < FIELD.groundY; y += 64) {
      for (let x = (y % 128 === 0 ? 0 : -32); x < FIELD.width; x += 64) {
        context.fillRect(x, y, 60, 60);
      }
    }
    // A window over the sink, night outside: the woods are close now.
    context.fillStyle = '#1c2a4a';
    roundRect(120, 70, 220, 160, 12);
    context.fill();
    context.fillStyle = '#e8f0ff';
    context.beginPath();
    context.arc(290, 120, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2a4a2a';
    context.beginPath();
    context.moveTo(120, 230);
    context.lineTo(220, 150);
    context.lineTo(340, 230);
    context.closePath();
    context.fill();
    // Hanging pans and a shelf of plates.
    context.strokeStyle = '#3a3a42';
    context.lineWidth = 5;
    for (const px of [620, 700, 780]) {
      context.beginPath();
      context.arc(px, 150, 34, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#8a7a5a';
    context.fillRect(900, 120, 260, 14);
    context.fillStyle = '#f2ead8';
    for (let i = 0; i < 5; i += 1) {
      context.beginPath();
      context.ellipse(930 + i * 48, 112, 18, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawWoodsBackdrop() {
    // The escape: dawn woods, the turkey is free.
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(1, '#ffd23e');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    context.fillStyle = '#3a6b2a';
    for (let i = 0; i < 9; i += 1) {
      const tx = 60 + i * 140;
      context.beginPath();
      context.moveTo(tx - 55, FIELD.groundY);
      context.lineTo(tx, 240 + (i % 3) * 40);
      context.lineTo(tx + 55, FIELD.groundY);
      context.closePath();
      context.fill();
      context.fillStyle = '#5a3a1a';
      context.fillRect(tx - 8, FIELD.groundY - 60, 16, 60);
      context.fillStyle = '#3a6b2a';
    }
  }

  function drawGround(state) {
    const stageIndex = state.stageIndex;
    if (state.escaped) {
      context.fillStyle = '#5a7a3a';
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#7d9b3a';
      context.fillRect(0, FIELD.groundY, FIELD.width, 10);
      return;
    }
    if (stageIndex === 2) {
      context.fillStyle = PALETTE.kitchenFloor;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#a87a4e';
      for (let x = -((state.distance * 40) % 96); x < FIELD.width; x += 96) {
        context.fillRect(x, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
      }
      return;
    }
    if (stageIndex === 1) {
      context.fillStyle = '#6e4a26';
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#8a6238';
      for (let x = -((state.distance * 40) % 140); x < FIELD.width; x += 140) {
        context.fillRect(x, FIELD.groundY + 30, 90, 10);
      }
      return;
    }
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts and pebbles scrolling past.
    context.fillStyle = PALETTE.grass;
    for (let i = 0; i < 14; i += 1) {
      const gx = (((i * 173 + 60) - state.distance * 40) % 1400 + 1400) % 1400 - 60;
      context.beginPath();
      context.moveTo(gx, FIELD.groundY + 26);
      context.lineTo(gx + 5, FIELD.groundY + 8);
      context.lineTo(gx + 10, FIELD.groundY + 26);
      context.closePath();
      context.fill();
    }
  }

  // ---------- actors ----------

  /** The turkey, big and readable: tail fan, round body, head, wattle, running legs. */
  function drawTurkey(state, big = false) {
    const t = state.turkey;
    const scale = big ? 1.6 : 1;
    const w = TURKEY.width * scale;
    const h = (t.ducking || t.hidden ? TURKEY.duckHeight : TURKEY.height) * scale;
    const cx = t.x + TURKEY.width / 2;
    const feet = t.y;
    const bodyY = feet - h * 0.55;
    const squash = t.onGround ? 1 : 0.92;
    const bob = t.onGround ? Math.sin(t.runCycle * 0.09) * 3 : 0;
    const legSwing = t.onGround ? Math.sin(t.runCycle * 0.09) * 14 : 10;

    // Tail fan behind the body.
    for (let i = 0; i < 4; i += 1) {
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(cx - 26 * scale, bodyY + 6 * scale, (34 - i * 5) * scale, Math.PI * 0.95, Math.PI * 2.05);
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, bodyY + bob, w * 0.36, h * 0.42 * squash, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4 * scale, bodyY + h * 0.2 + bob, w * 0.2, h * 0.2 * squash, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 2 * scale, bodyY + bob, w * 0.18, h * 0.26 * squash, -0.5, 0, Math.PI * 2);
    context.fill();
    // Head, beak, wattle.
    const headX = cx + w * 0.34;
    const headY = bodyY - h * 0.42 + bob;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 13 * scale, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(headX + 5 * scale, headY - 3 * scale, 2.5 * scale, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 10 * scale, headY - 2 * scale);
    context.lineTo(headX + 24 * scale, headY + 3 * scale);
    context.lineTo(headX + 10 * scale, headY + 6 * scale);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(headX + 8 * scale, headY + 12 * scale, 5 * scale, 8 * scale, 0.3, 0, Math.PI * 2);
    context.fill();
    // Legs, running.
    if (!t.ducking && !t.hidden) {
      context.strokeStyle = PALETTE.turkeyLeg;
      context.lineWidth = 6 * scale;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 8 * scale, feet - 6 * scale);
      context.lineTo(cx - 8 * scale + legSwing, feet);
      context.moveTo(cx + 8 * scale, feet - 6 * scale);
      context.lineTo(cx + 8 * scale - legSwing, feet);
      context.stroke();
    }
    // Dash speed lines.
    if (t.dashing) {
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const ly = bodyY - 20 + i * 20;
        context.beginPath();
        context.moveTo(cx - w * 0.6 - i * 26, ly);
        context.lineTo(cx - w * 0.2 - i * 26, ly);
        context.stroke();
      }
    }
    // Dust puffs while running on the ground.
    if (t.onGround && !t.hidden && Math.floor(t.runCycle / 24) % 2 === 0) {
      context.fillStyle = 'rgba(220,200,160,0.5)';
      context.beginPath();
      context.arc(cx - 30, FIELD.groundY - 4, 7, 0, Math.PI * 2);
      context.arc(cx - 44, FIELD.groundY - 2, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The farmer, chasing from the left edge: hat, beard, overalls, pitchfork. */
  function drawFarmer(state) {
    const f = state.farmer;
    if (f.gap >= FARMER.visibleGap) return;
    const x = Math.max(-30, TURKEY_X - f.gap - 70);
    const feet = FIELD.groundY;
    const run = Math.sin(state.elapsed * 14) * 10;
    const searching = f.mode === FARMER_MODE_SEARCH;
    const cornered = f.mode === FARMER_MODE_CORNER;
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 12;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 40, feet - 70);
    context.lineTo(x + 40 + run, feet);
    context.moveTo(x + 62, feet - 70);
    context.lineTo(x + 62 - run, feet);
    context.stroke();
    // Body: shirt and overalls.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(x + 22, feet - 150, 62, 86, 14);
    context.fill();
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 22, feet - 96, 62, 26);
    context.fillStyle = '#d8c040';
    context.fillRect(x + 30, feet - 96, 8, 26);
    context.fillRect(x + 68, feet - 96, 8, 26);
    // Arms reaching forward, pitchfork in hand.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(x + 76, feet - 130);
    context.lineTo(x + 108, feet - 108);
    context.stroke();
    context.strokeStyle = '#8a7a5a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 104, feet - 190);
    context.lineTo(x + 116, feet - 60);
    context.stroke();
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 4;
    for (const prong of [-6, 0, 6]) {
      context.beginPath();
      context.moveTo(x + 104 + prong, feet - 190);
      context.lineTo(x + 104 + prong, feet - 214);
      context.stroke();
    }
    // Head, beard, hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 53, feet - 168, 24, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.arc(x + 53, feet - 152, 20, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 53, feet - 186, 34, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x + 33, feet - 210, 40, 26);
    // Cornered: he is angry. Searching: a "?" floats over him.
    if (cornered) {
      text('!', x + 53, feet - 240, 44, PALETTE.danger, 'center', 'bold');
    } else if (searching) {
      text('?', x + 53, feet - 240, 44, PALETTE.text, 'center', 'bold');
    }
  }

  // ---------- entities ----------

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x, item.y + 12, item.width, 8);
    context.fillRect(item.x, item.y + item.height - 22, item.width, 8);
    context.fillStyle = PALETTE.fenceDark;
    context.fillRect(item.x, item.y, item.width, 4);
  }

  function drawHay(item) {
    context.fillStyle = PALETTE.hay;
    roundRect(item.x, item.y, item.width, item.height, 16);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      context.beginPath();
      context.moveTo(item.x + 10, item.y + 14 + i * 16);
      context.lineTo(item.x + item.width - 10, item.y + 14 + i * 16);
      context.stroke();
    }
    context.fillStyle = PALETTE.hayDark;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + 8, 10, 0, Math.PI * 2);
    context.fill();
  }

  function drawKnifeFall(item) {
    if (item.t > 0) {
      // Telegraph: the landing shadow grows as the drop nears.
      const grow = 1 - item.t / KNIFE_FALL.telegraph;
      context.fillStyle = `rgba(60,20,10,${0.25 + grow * 0.4})`;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, FIELD.groundY - 4, 8 + grow * 22, 5 + grow * 3, 0, 0, Math.PI * 2);
      context.fill();
      text('!', item.x + item.width / 2, FIELD.groundY - 40, 30, PALETTE.danger, 'center', 'bold');
      return;
    }
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(item.x + item.width * 0.35, item.y, item.width * 0.3, item.height * 0.3);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(item.x, item.y + item.height * 0.3);
    context.lineTo(item.x + item.width, item.y + item.height * 0.3);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y + item.height * 0.3);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.stroke();
  }

  function drawKnifeThrow(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(Math.sin(item.x * 0.05) * 0.4);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-item.width / 2, -4, 16, 8);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-item.width / 2 + 16, -6);
    context.lineTo(item.width / 2, 0);
    context.lineTo(-item.width / 2 + 16, 6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawOvenVent(item) {
    context.fillStyle = PALETTE.oven;
    roundRect(item.x, item.y, item.width, item.height, 6);
    context.fill();
    context.strokeStyle = '#77777f';
    context.lineWidth = 3;
    for (let i = 1; i < 5; i += 1) {
      context.beginPath();
      context.moveTo(item.x + (i * item.width) / 5, item.y + 4);
      context.lineTo(item.x + (i * item.width) / 5, item.y + item.height - 4);
      context.stroke();
    }
    if (item.t > 0 && item.phase === 1) {
      // Telegraph: steam hisses before the jet.
      context.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(item.x + 20 + i * 26, item.y - 12 - i * 8 - Math.sin(item.t * 9 + i) * 4, 7, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item.phase === 2) {
      // The flame column.
      const flick = Math.sin(Date.now() / 40) * 8;
      const grad = context.createLinearGradient(0, FIELD.groundY, 0, FIELD.groundY - OVEN_VENT.flameHeight);
      grad.addColorStop(0, PALETTE.flame);
      grad.addColorStop(1, PALETTE.flameCore);
      context.fillStyle = grad;
      context.beginPath();
      context.moveTo(item.x + 8, FIELD.groundY);
      context.quadraticCurveTo(item.x + item.width / 2 + flick, FIELD.groundY - OVEN_VENT.flameHeight - 30,
        item.x + item.width - 8, FIELD.groundY);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.flameCore;
      context.beginPath();
      context.moveTo(item.x + 24, FIELD.groundY);
      context.quadraticCurveTo(item.x + item.width / 2 - flick, FIELD.groundY - OVEN_VENT.flameHeight * 0.6,
        item.x + item.width - 24, FIELD.groundY);
      context.closePath();
      context.fill();
    }
  }

  function drawCorn(item, golden) {
    if (golden) {
      context.fillStyle = 'rgba(255,228,92,0.35)';
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, 30 + Math.sin(Date.now() / 200) * 4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = golden ? PALETTE.golden : PALETTE.corn;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width * 0.42, item.height * 0.5, 0.3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = golden ? '#c9972a' : '#d8a920';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(item.x + item.width / 2 + i * 8, item.y + 4);
      context.lineTo(item.x + item.width / 2 + i * 8, item.y + item.height - 4);
      context.stroke();
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(item.x + 4, item.y + item.height - 6);
    context.lineTo(item.x + item.width - 4, item.y + item.height - 6);
    context.lineTo(item.x + item.width / 2, item.y + item.height + 8);
    context.closePath();
    context.fill();
  }

  function drawEntities(state) {
    // Hay bales behind the turkey when it hides: draw the hidden bale last.
    let hiddenBale = null;
    for (const item of state.items) {
      if (!item.active) continue;
      if (item === state.turkey.hiddenBale) {
        hiddenBale = item;
        continue;
      }
      if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_HAY) drawHay(item);
      else if (item.kind === KIND_KNIFE_FALL) drawKnifeFall(item);
      else if (item.kind === KIND_KNIFE_THROW) drawKnifeThrow(item);
      else if (item.kind === KIND_OVEN_VENT) drawOvenVent(item);
      else if (item.kind === KIND_CORN) drawCorn(item, false);
      else drawCorn(item, true);
    }
    if (state.turkey.hidden) drawTurkey(state);
    if (hiddenBale !== null) drawHay(hiddenBale);
  }

  // ---------- HUD and buttons ----------

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x + 15, y + 26);
    context.bezierCurveTo(x - 2, y + 12, x + 4, y - 2, x + 15, y + 6);
    context.bezierCurveTo(x + 26, y - 2, x + 32, y + 12, x + 15, y + 26);
    context.closePath();
    context.fill();
  }

  function drawHud(state, extra) {
    // Top bar.
    context.fillStyle = 'rgba(42,26,14,0.55)';
    roundRect(12, 12, FIELD.width - 24, 56, 14);
    context.fill();
    text(scoreLabel(state.score), 30, 50, 28, PALETTE.text, 'left', 'bold');
    const stage = STAGES[state.stageIndex];
    text(stage.name, FIELD.width / 2, 40, 24, PALETTE.muted, 'center', 'bold');
    text(distLabel(`${Math.floor(state.distance)} m`), FIELD.width / 2, 62, 20, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 30 - LIVES * (HEART.size + HEART.gap) + HEART.gap;
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(firstHeart + i * (HEART.size + HEART.gap), 20, i < state.lives);
    }
    // Dash cooldown pip under the score.
    const frac = state.turkey.dashCooldown > 0 ? 1 - state.turkey.dashCooldown / 1.0 : 1;
    context.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(30, 56, 120, 6, 3);
    context.fill();
    context.fillStyle = frac >= 1 ? PALETTE.golden : PALETTE.text;
    roundRect(30, 56, 120 * Math.max(0, Math.min(1, frac)), 6, 3);
    context.fill();
    text('DASH', 158, 62, 13, PALETTE.muted, 'left', 'bold');
    // Small pause / mute buttons, top right above the bar.
    buttons.pause = { x: FIELD.width - 96, y: 84, w: 36, h: 36 };
    buttons.mute = { x: FIELD.width - 52, y: 84, w: 36, h: 36 };
    for (const [key, label] of [['pause', 'II'], ['mute', extra.muted ? 'X' : 'S']]) {
      const b = buttons[key];
      context.fillStyle = 'rgba(42,26,14,0.6)';
      roundRect(b.x, b.y, b.w, b.h, 10);
      context.fill();
      context.strokeStyle = PALETTE.buttonEdge;
      context.lineWidth = 2;
      roundRect(b.x, b.y, b.w, b.h, 10);
      context.stroke();
      text(label, b.x + b.w / 2, b.y + b.h / 2 + 6, 16, PALETTE.text, 'center', 'bold');
    }
  }

  function drawButtons() {
    const size = 92;
    const y = FIELD.height - size - 18;
    const defs = [
      ['hide', FIELD.width - size * 3 - 36, 'HIDE', 'v'],
      ['dash', FIELD.width - size * 2 - 24, 'DASH', '>>'],
      ['jump', FIELD.width - size - 12, 'JUMP', '^'],
    ];
    for (const [key, x, label, glyph] of defs) {
      buttons[key] = { x, y, w: size, h: size };
      context.fillStyle = 'rgba(58,36,16,0.72)';
      context.beginPath();
      context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.buttonEdge;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x + size / 2, y + size / 2, size / 2 - 2, 0, Math.PI * 2);
      context.stroke();
      text(glyph, x + size / 2, y + size / 2 + 2, 26, PALETTE.text, 'center', 'bold');
      text(label, x + size / 2, y + size / 2 + 26, 14, PALETTE.muted, 'center', 'bold');
    }
  }

  // ---------- screens ----------

  function drawPanel(title, lines, prompt, accent) {
    const width = 680;
    const height = 190 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,12,6,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 4;
    roundRect(x, y, width, height, 18);
    context.stroke();
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 36, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 24, PALETTE.golden, 'center', 'bold');
  }

  function drawTitle(state, best) {
    drawSky(state);
    drawFarmyardBackdrop(state);
    drawGround(state);
    drawEntities(state);
    // The big turkey, centre stage.
    const saved = { ...state.turkey };
    state.turkey.x = FIELD.width / 2 - TURKEY.width / 2 - 260;
    state.turkey.y = FIELD.groundY;
    drawTurkey(state, true);
    Object.assign(state.turkey, saved);
    // Title block on the right.
    context.fillStyle = 'rgba(42,26,14,0.62)';
    roundRect(560, 90, 660, 420, 20);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    roundRect(560, 90, 660, 420, 20);
    context.stroke();
    text('THE GREAT', 890, 168, 44, PALETTE.text, 'center', 'bold');
    text('GOBBLE', 890, 232, 72, PALETTE.golden, 'center', 'bold');
    text('ESCAPE', 890, 300, 72, PALETTE.golden, 'center', 'bold');
    text('A turkey\'s last run before Thanksgiving', 890, 344, 20, PALETTE.muted, 'center');
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) text('Press SPACE to run', 890, 402, 28, PALETTE.text, 'center', 'bold');
    text(bestLabel(best), 890, 446, 20, PALETTE.muted, 'center');
    text('Jump: Space / W / Up    Dash: Shift    Hide: Down / S', 890, 484, 17, PALETTE.muted, 'center');
    drawButtons();
  }

  function drawField(state, escaped) {
    if (escaped) {
      drawWoodsBackdrop();
    } else if (state.stageIndex === 2) {
      drawKitchenBackdrop();
    } else if (state.stageIndex === 1) {
      drawBarnBackdrop();
    } else {
      drawSky(state);
      drawFarmyardBackdrop(state);
    }
    drawGround(state);
    drawFarmer(state);
    if (!state.turkey.hidden) drawTurkey(state);
    drawEntities(state);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best, extra = {}) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawField(state, state.escaped);
    drawHud(state, extra);
    if (screen === SCREEN_PLAY) {
      drawButtons();
      // A "spotted" warning while the farmer is close.
      if (state.farmer.gap <= 120 && !state.over) {
        const pulse = 0.6 + Math.sin(Date.now() / 120) * 0.4;
        context.fillStyle = `rgba(229,83,75,${pulse})`;
        roundRect(FIELD.width / 2 - 150, 88, 300, 40, 12);
        context.fill();
        text('HE IS RIGHT BEHIND YOU!', FIELD.width / 2, 116, 20, '#fff', 'center', 'bold');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The knives will wait for you.', 'The farmer will too.'], 'Press P to keep running');
      return;
    }
    if (screen === SCREEN_OVER) {
      if (state.escaped) {
        drawPanel('FREE AT LAST!', [
          finalLabel(state.score),
          finalDistLabel(`${Math.floor(state.distance)} m of freedom`),
          bestLabel(best),
        ], 'Press SPACE to run again', PALETTE.golden);
      } else {
        drawPanel('DINNER IS SERVED...', [
          'The farmer caught you at last.',
          finalLabel(state.score),
          finalDistLabel(`${Math.floor(state.distance)} m from the woods`),
          bestLabel(best),
        ], 'Press SPACE to run again', PALETTE.danger);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, buttons };
}
