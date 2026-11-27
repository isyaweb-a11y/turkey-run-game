// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text: a turkey, a chasing farmer, the farmyard, the barn and
// the kitchen, plus the HUD and the panels. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.
import { ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, RUN, STAGES } from './config.js';
import {
  KIND_CORN,
  KIND_CRATE,
  KIND_FEATHER,
  KIND_FENCE,
  KIND_FLAME,
  KIND_HAY,
  KIND_KNIFE,
  KIND_PIE,
  KIND_POT,
  KIND_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 36, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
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
  const distanceLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');
  const stageLabel = cachedLabel('');
  let shakeTime = 0;
  let shakeMagnitude = 0;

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
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  /** Pixels the world has scrolled, for the parallax layers. */
  function scrolled(state) {
    return state.distance / RUN.metresPerPixel;
  }

  function drawSky(state) {
    const stage = STAGES[state.stage];
    const sky = stage.name === 'KITCHEN' ? PALETTE.kitchenSky : stage.name === 'BARN' ? PALETTE.barnSky : PALETTE.farmSky;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, sky[0]);
    gradient.addColorStop(0.6, sky[1]);
    gradient.addColorStop(1, sky[2]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // A low autumn sun and slow clouds.
    const sunX = 1050;
    const sunY = 110;
    context.fillStyle = '#ffe9a8';
    context.beginPath();
    context.arc(sunX, sunY, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 233, 168, 0.25)';
    context.beginPath();
    context.arc(sunX, sunY, 70, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 243, 221, 0.85)';
    const scroll = scrolled(state);
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 380 - scroll * 0.12) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + index * 36;
      context.beginPath();
      context.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 52, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBackdrop(state) {
    const scroll = scrolled(state);
    const stage = STAGES[state.stage];
    if (stage.name === 'KITCHEN') {
      // A warm tiled kitchen wall, hanging pans, and the oven's glow from the right.
      context.fillStyle = '#6e2f26';
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
      context.strokeStyle = 'rgba(255, 220, 180, 0.18)';
      context.lineWidth = 2;
      for (let y = 40; y < FIELD.groundY; y += 64) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(FIELD.width, y);
        context.stroke();
      }
      for (let x = 0; x < FIELD.width; x += 64) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, FIELD.groundY);
        context.stroke();
      }
      context.fillStyle = '#3a1f18';
      for (let index = 0; index < 5; index += 1) {
        const px = ((index * 300 - scroll * 0.3) % 1500 + 1500) % 1500 - 60;
        context.beginPath();
        context.arc(px, 150, 34, 0, Math.PI * 2);
        context.fill();
        context.fillRect(px - 4, 116, 8, 22);
      }
      const glow = context.createRadialGradient(FIELD.width - 60, FIELD.groundY - 120, 40, FIELD.width - 60, FIELD.groundY - 120, 420);
      glow.addColorStop(0, 'rgba(255, 157, 46, 0.5)');
      glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
      context.fillStyle = glow;
      context.fillRect(FIELD.width - 480, 0, 480, FIELD.groundY);
      return;
    }
    // Rolling hills, then the farm's silhouettes: a barn, a fence line, round trees.
    context.fillStyle = stage.name === 'BARN' ? '#7d5a38' : '#8a6b42';
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 90 - Math.sin((x + scroll * 0.25) / 220) * 26);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    const barnX = ((900 - scroll * 0.4) % 1700 + 1700) % 1700 - 200;
    context.fillStyle = '#a33b2e';
    context.fillRect(barnX, FIELD.groundY - 190, 190, 190);
    context.fillStyle = '#7e2a20';
    context.beginPath();
    context.moveTo(barnX - 12, FIELD.groundY - 190);
    context.lineTo(barnX + 95, FIELD.groundY - 250);
    context.lineTo(barnX + 202, FIELD.groundY - 190);
    context.closePath();
    context.fill();
    context.fillStyle = '#f2e3c2';
    context.fillRect(barnX + 70, FIELD.groundY - 120, 50, 120);
    context.fillStyle = '#5d3f2a';
    for (let index = 0; index < 7; index += 1) {
      const fx = ((index * 210 - scroll * 0.6) % 1500 + 1500) % 1500 - 110;
      context.fillRect(fx, FIELD.groundY - 66, 8, 66);
      context.fillRect(fx + 8, FIELD.groundY - 60, 60, 6);
      context.fillRect(fx + 8, FIELD.groundY - 40, 60, 6);
    }
    context.fillStyle = stage.name === 'BARN' ? '#5c7a3a' : '#6d8f45';
    for (let index = 0; index < 5; index += 1) {
      const tx = ((index * 330 - scroll * 0.5) % 1600 + 1600) % 1600 - 160;
      context.beginPath();
      context.arc(tx, FIELD.groundY - 120, 52, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d3f2a';
      context.fillRect(tx - 6, FIELD.groundY - 120, 12, 120);
      context.fillStyle = stage.name === 'BARN' ? '#5c7a3a' : '#6d8f45';
    }
  }

  function drawGround(state) {
    const stage = STAGES[state.stage];
    const ground = stage.name === 'KITCHEN' ? PALETTE.groundKitchen : stage.name === 'BARN' ? PALETTE.groundBarn : PALETTE.groundFarm;
    context.fillStyle = ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    if (stage.name !== 'KITCHEN') {
      context.fillStyle = PALETTE.grass;
      context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    } else {
      context.fillStyle = '#2c1812';
      context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    }
    // Scuffed dirt and straw rushing past.
    context.fillStyle = 'rgba(0, 0, 0, 0.18)';
    const scroll = scrolled(state);
    for (let index = 0; index < 24; index += 1) {
      const x = ((index * 97 - scroll) % 1400 + 1400) % 1400 - 60;
      const y = FIELD.groundY + 18 + ((index * 37) % 56);
      context.fillRect(x, y, 14, 4);
    }
  }

  /** The turkey: a flat brown body under a fan of tail feathers, a small head, red wattle. */
  function drawTurkey(state) {
    const turkey = state.turkey;
    const x = 300;
    const feet = FIELD.groundY - turkey.height;
    const sliding = turkey.sliding > 0;
    const blink = turkey.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0;
    if (blink) return;
    const bob = turkey.height === 0 && !sliding ? Math.sin(turkey.runPhase) * 3 : 0;
    const bodyY = feet - 30 + bob;
    context.save();
    context.translate(x + 32, bodyY);
    if (sliding) context.scale(1.25, 0.55);
    // Tail fan.
    for (let index = 0; index < 5; index += 1) {
      context.fillStyle = PALETTE.turkeyTail[index % 3];
      context.save();
      context.translate(-14, 2);
      context.rotate(-0.9 + index * 0.45);
      context.beginPath();
      context.ellipse(0, -26, 9, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body, wing, head, beak, wattle, eye.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(6, 0, 30, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6e3f22';
    context.beginPath();
    context.ellipse(2, -4, 16, 10, -0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(30, -24, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(39, -26);
    context.lineTo(50, -21);
    context.lineTo(39, -18);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.arc(34, -14, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c1410';
    context.beginPath();
    context.arc(33, -27, 2.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Legs: two scrabbling lines while running, tucked while jumping.
    context.strokeStyle = '#f2a93b';
    context.lineWidth = 4;
    context.lineCap = 'round';
    const legSwing = turkey.height === 0 ? Math.sin(turkey.runPhase) * 10 : 6;
    context.beginPath();
    context.moveTo(x + 22, feet - 8);
    context.lineTo(x + 22 + legSwing, feet);
    context.moveTo(x + 42, feet - 8);
    context.lineTo(x + 42 - legSwing, feet);
    context.stroke();
  }

  /** The farmer: overalls, a straw hat and a pitchfork, running in from the left. */
  function drawFarmer(state) {
    const gap = state.gap;
    const x = 300 - gap - 64;
    const feet = FIELD.groundY;
    const phase = state.elapsed * 9;
    const bob = Math.abs(Math.sin(phase)) * 4;
    context.save();
    context.translate(x, feet - bob);
    // Legs.
    context.strokeStyle = '#3a2c22';
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(18, -34);
    context.lineTo(10 + Math.sin(phase) * 12, 0);
    context.moveTo(38, -34);
    context.lineTo(46 - Math.sin(phase) * 12, 0);
    context.stroke();
    // Body in overalls, arms pumping.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(8, -78, 44, 46);
    context.fillStyle = '#2f4a6e';
    context.fillRect(8, -52, 44, 20);
    context.strokeStyle = '#e8b98a';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(10, -70);
    context.lineTo(-6 + Math.sin(phase) * 8, -48);
    context.moveTo(50, -70);
    context.lineTo(64 - Math.sin(phase) * 8, -52);
    context.stroke();
    // Head, hat, moustache.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(30, -90, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(30, -100, 30, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(16, -116, 28, 18);
    context.fillStyle = '#5d3f2a';
    context.fillRect(24, -82, 14, 4);
    // Pitchfork held high.
    context.strokeStyle = '#8a6d4b';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(58, -58);
    context.lineTo(72, -128);
    context.stroke();
    context.strokeStyle = '#d7dce3';
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.moveTo(72 + index * 6, -128);
      context.lineTo(72 + index * 6, -146);
      context.stroke();
    }
    context.restore();
    // "HEY!" when he is close enough to smell the gravy.
    if (gap < 90) {
      context.fillStyle = '#fff3dd';
      roundRect(x + 40, FIELD.groundY - 210, 92, 44, 10);
      context.fill();
      context.fillStyle = '#1c1410';
      context.beginPath();
      context.moveTo(x + 56, FIELD.groundY - 168);
      context.lineTo(x + 66, FIELD.groundY - 152);
      context.lineTo(x + 74, FIELD.groundY - 168);
      context.closePath();
      context.fill();
      text('HEY!', x + 86, FIELD.groundY - 178, 26, '#b3261e', 'center');
    }
  }

  function drawObstacle(item, state) {
    const x = item.x;
    const y = item.y;
    if (item.kind === KIND_FENCE) {
      context.fillStyle = '#8a5a33';
      context.fillRect(x, y, 6, item.height);
      context.fillRect(x + item.width - 6, y, 6, item.height);
      context.fillRect(x, y + 8, item.width, 7);
      context.fillRect(x, y + 28, item.width, 7);
    } else if (item.kind === KIND_PUMPKIN) {
      context.fillStyle = '#e07b2e';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b85c1a';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, item.width / 3, item.height / 2, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#5c7a3a';
      context.fillRect(x + item.width / 2 - 3, y - 8, 6, 10);
    } else if (item.kind === KIND_HAY) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c9a227';
      context.lineWidth = 2;
      for (let index = -2; index <= 2; index += 1) {
        context.beginPath();
        context.moveTo(x + item.width / 2 + index * 12, y + 8);
        context.lineTo(x + item.width / 2 + index * 12, y + item.height - 8);
        context.stroke();
      }
    } else if (item.kind === KIND_CRATE) {
      context.fillStyle = '#a97c50';
      context.fillRect(x, y, item.width, item.height);
      context.strokeStyle = '#7a5230';
      context.lineWidth = 3;
      context.strokeRect(x + 2, y + 2, item.width - 4, item.height - 4);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + item.width, y + item.height);
      context.moveTo(x + item.width, y);
      context.lineTo(x, y + item.height);
      context.stroke();
    } else if (item.kind === KIND_KNIFE) {
      const handle = item.height * 0.32;
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(x + item.width * 0.36, y, item.width * 0.28, handle);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(x, y + handle);
      context.lineTo(x + item.width, y + handle);
      context.lineTo(x + item.width / 2, y + item.height);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 255, 255, 0.5)';
      context.fillRect(x + item.width * 0.3, y + handle + 4, 3, item.height * 0.4);
    } else if (item.kind === KIND_FLAME) {
      // The oven vent: a grate on the floor, and a jet of flame when it is on.
      context.fillStyle = '#3a3a3a';
      context.fillRect(x - 4, FIELD.groundY - 8, item.width + 8, 8);
      context.strokeStyle = '#222';
      context.lineWidth = 2;
      for (let index = 0; index < 4; index += 1) {
        context.beginPath();
        context.moveTo(x + 6 + index * 13, FIELD.groundY - 8);
        context.lineTo(x + 6 + index * 13, FIELD.groundY);
        context.stroke();
      }
      if (item.height > 20) {
        const flicker = Math.sin(state.elapsed * 22 + item.phase) * 6;
        context.fillStyle = PALETTE.flame;
        context.beginPath();
        context.moveTo(x, FIELD.groundY - 6);
        context.quadraticCurveTo(x + item.width / 2 - 14, FIELD.groundY - item.height - flicker, x + item.width / 2, FIELD.groundY - item.height - 14 - flicker);
        context.quadraticCurveTo(x + item.width / 2 + 14, FIELD.groundY - item.height - flicker, x + item.width, FIELD.groundY - 6);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.flameCore;
        context.beginPath();
        context.moveTo(x + 12, FIELD.groundY - 6);
        context.quadraticCurveTo(x + item.width / 2, FIELD.groundY - item.height * 0.55, x + item.width - 12, FIELD.groundY - 6);
        context.closePath();
        context.fill();
      }
    } else if (item.kind === KIND_POT) {
      // A copper pot swinging on a hook from the ceiling: stay low and run under it.
      context.strokeStyle = '#2c1812';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x + item.width / 2, 0);
      context.lineTo(x + item.width / 2, y);
      context.stroke();
      context.fillStyle = '#b0663a';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#8a4a26';
      context.beginPath();
      context.ellipse(x + item.width / 2, y + 6, item.width / 2 - 6, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPickup(item, state) {
    const bobY = item.y + Math.sin(item.bob) * 4;
    if (item.kind === KIND_CORN) {
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(item.x + item.size / 2, bobY + item.size / 2, item.size / 2, item.size / 2 - 2, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#c9a227';
      for (let index = 0; index < 3; index += 1) {
        context.fillRect(item.x + 6 + index * 6, bobY + 5, 2, item.size - 10);
      }
      context.fillStyle = '#5c7a3a';
      context.beginPath();
      context.ellipse(item.x + item.size / 2, bobY + 2, 8, 4, -0.5, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_FEATHER) {
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(item.x + item.size / 2, bobY + item.size / 2, 8, item.size / 2, 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#e8a33c';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(item.x + item.size / 2, bobY + 4);
      context.lineTo(item.x + item.size / 2, bobY + item.size - 2);
      context.stroke();
    } else if (item.kind === KIND_PIE) {
      context.fillStyle = '#e8c15a';
      context.beginPath();
      context.moveTo(item.x, bobY + item.size);
      context.lineTo(item.x + item.size, bobY + item.size);
      context.lineTo(item.x + item.size / 2, bobY + 2);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.arc(item.x + item.size / 2, bobY + item.size - 6, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, best) {
    const stage = STAGES[state.stage];
    // Top strip.
    context.fillStyle = 'rgba(20, 12, 8, 0.55)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(scoreLabel(state.score), 24, 42, 30, PALETTE.text, 'left');
    text(bestLabel(Math.max(best, state.score)), 220, 42, 22, PALETTE.muted, 'left');
    text(stageLabel(stage.name), FIELD.width / 2, 40, 26, PALETTE.text, 'center');
    // Distance progress: a bar with a turkey at the front and the farmhouse at the end.
    const barX = FIELD.width / 2 - 190;
    const barY = 50;
    const barW = 380;
    context.fillStyle = 'rgba(255, 243, 221, 0.25)';
    roundRect(barX, barY, barW, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.feather;
    roundRect(barX, barY, barW * Math.min(1, state.distance / ESCAPE_DISTANCE), 10, 5);
    context.fill();
    text(distanceLabel(`${Math.floor(state.distance)}m / ${ESCAPE_DISTANCE}m`), FIELD.width / 2, 92, 18, PALETTE.text, 'center');
    // Lives as hearts, top right.
    for (let index = 0; index < LIVES; index += 1) {
      const hx = FIELD.width - 40 - index * (LIFE_SIZE + LIFE_GAP);
      const hy = 34;
      context.fillStyle = index < state.lives ? '#ff5a4e' : 'rgba(255, 243, 221, 0.25)';
      context.beginPath();
      context.arc(hx - 6, hy - 4, 7, 0, Math.PI * 2);
      context.arc(hx + 6, hy - 4, 7, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(hx - 12, hy - 2);
      context.lineTo(hx, hy + 12);
      context.lineTo(hx + 12, hy - 2);
      context.closePath();
      context.fill();
    }
    // The farmer meter: how close the chase is, under the top strip.
    const meterX = 24;
    const meterY = 78;
    const meterW = 220;
    const closeness = 1 - state.gap / 280;
    text('FARMER', meterX, meterY + 14, 16, state.gap < 60 ? PALETTE.danger : PALETTE.muted, 'left');
    context.fillStyle = 'rgba(255, 243, 221, 0.25)';
    roundRect(meterX + 80, meterY, meterW, 12, 6);
    context.fill();
    context.fillStyle = state.gap < 60 ? PALETTE.danger : state.gap < 120 ? '#f2a93b' : '#7fae5a';
    roundRect(meterX + 80, meterY, meterW * Math.max(0, Math.min(1, closeness)), 12, 6);
    context.fill();
    if (state.gap < 60) {
      const flash = Math.floor(state.elapsed * 6) % 2 === 0;
      if (flash) text("HE'S RIGHT BEHIND YOU!", FIELD.width / 2, 128, 24, PALETTE.danger, 'center');
    }
    if (state.boost > 0) text('FEATHER BOOST!', FIELD.width - 24, 100, 20, PALETTE.feather, 'right');
  }

  function drawPanel(lines, prompt) {
    const height = PANEL.top + PANEL.line * lines.length + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 12, 8, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    let lineY = y + PANEL.top;
    for (const line of lines) {
      text(line.text, FIELD.width / 2, lineY, line.size, line.color, 'center');
      lineY += PANEL.line;
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.muted, 'center');
  }

  function drawTitle(state, best) {
    drawPanel(
      [
        { text: 'TURKEY RUN', size: 64, color: PALETTE.text },
        { text: 'The Great Escape', size: 30, color: PALETTE.feather },
        { text: 'Thanksgiving is coming. The farmer is coming faster.', size: 22, color: PALETTE.muted },
        { text: 'Jump the fences, dodge the knives, outrun the oven.', size: 22, color: PALETTE.muted },
        { text: 'SPACE / CLICK — jump      ↓ — slide      → — sprint', size: 20, color: PALETTE.text },
        { text: 'Escape 2000m through the farmyard, the barn and the kitchen.', size: 20, color: PALETTE.muted },
        { text: best > 0 ? `Best score: ${best}` : 'No turkey has escaped yet. Be the first.', size: 20, color: PALETTE.feather },
      ],
      'Press SPACE or click to run',
    );
  }

  function drawPaused() {
    drawPanel(
      [
        { text: 'PAUSED', size: 52, color: PALETTE.text },
        { text: 'The turkey catches its breath.', size: 22, color: PALETTE.muted },
        { text: 'P / ESC — keep running      M — sound on / off', size: 20, color: PALETTE.text },
      ],
      'Press P or SPACE to continue',
    );
  }

  function drawOver(state, best, result) {
    const escaped = result === 'escaped';
    drawPanel(
      escaped
        ? [
            { text: 'ESCAPED!', size: 60, color: PALETTE.feather },
            { text: 'The turkey made it to the woods. Thanksgiving is cancelled.', size: 22, color: PALETTE.muted },
            { text: `Score ${state.score}   •   Distance ${Math.floor(state.distance)}m`, size: 24, color: PALETTE.text },
            { text: `Best ${Math.max(best, state.score)}`, size: 22, color: PALETTE.feather },
          ]
        : [
            { text: 'CAUGHT!', size: 60, color: PALETTE.danger },
            { text: 'The farmer has his dinner. The turkey had a good run, though.', size: 22, color: PALETTE.muted },
            { text: `Score ${state.score}   •   Distance ${Math.floor(state.distance)}m`, size: 24, color: PALETTE.text },
            { text: `Best ${Math.max(best, state.score)}`, size: 22, color: PALETTE.feather },
          ],
      'Press SPACE or click to run again',
    );
  }

  function draw(state, screen, best, result) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (shakeTime > 0) {
      shakeTime -= 1 / 60;
      const magnitude = shakeMagnitude * (shakeTime > 0 ? 1 : 0);
      context.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.save();
    context.beginPath();
    context.rect(0, 0, FIELD.width, FIELD.height);
    context.clip();
    drawSky(state);
    drawBackdrop(state);
    drawGround(state);
    for (const item of state.pickups) if (item.active) drawPickup(item, state);
    for (const item of state.obstacles) if (item.active) drawObstacle(item, state);
    drawFarmer(state);
    drawTurkey(state);
    if (screen !== SCREEN_TITLE) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best, result);
    context.restore();
  }

  return {
    draw,
    shake() {
      shakeTime = 0.35;
      shakeMagnitude = 10;
    },
  };
}
