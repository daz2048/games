// Turns keyboard, mouse and touch into the simulation's input object, one tick at a time.
import { neutralInput } from '#sim/match';

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

export function createInput({ canvas, controls, pickWorld, getAim, command, cycleWeapon, selectSlot }) {
  const held = { left: false, right: false, up: false, down: false, charge: false };
  const pending = { jump: false, hop: false, skip: false, select: null, fuse: 0, target: null };
  const mouse = { active: false, x: 0, y: 0, drag: null };
  let enabled = false;

  const typing = event => event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]');

  function clear() {
    for (const key of Object.keys(held)) held[key] = false;
    pending.jump = pending.hop = pending.skip = false;
    pending.select = null;
    pending.fuse = 0;
    pending.target = null;
  }

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || typing(event)) return;
    const key = event.key;
    const lower = key.toLowerCase();
    if (lower === 'p' && !event.repeat) { command('pause'); return; }
    if (lower === 's' && !event.repeat) { command('sound'); return; }
    if (lower === 'm' && !event.repeat) { command('music'); return; }
    if (lower === 'c' && !event.repeat) { command('camera'); return; }
    if (lower === 'r' && !event.repeat && enabled) { command('restart'); return; }
    if (!enabled) return;
    if (KEYS[key]) {
      event.preventDefault();
      held[KEYS[key]] = true;
      if (key === 'ArrowUp' || key === 'ArrowDown') mouse.active = false;
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) held.charge = true;
    } else if ((lower === 'w' || key === 'Enter') && !event.repeat) {
      event.preventDefault();
      if (event.shiftKey) pending.hop = true;
      else pending.jump = true;
    } else if (key === 'Backspace' && !event.repeat) {
      event.preventDefault();
      pending.hop = true;
    } else if (lower === 'x' && !event.repeat) pending.skip = true;
    else if (lower === 'q' && !event.repeat) pending.select = cycleWeapon(-1);
    else if (lower === 'e' && !event.repeat) pending.select = cycleWeapon(1);
    else if ((key === '[' || key === '-') && !event.repeat) pending.fuse = -1;
    else if ((key === ']' || key === '=' || key === '+') && !event.repeat) pending.fuse = 1;
    else if (/^[0-9]$/.test(key) && !event.repeat) pending.select = selectSlot(key === '0' ? 9 : Number(key) - 1);
  });

  document.addEventListener('keyup', event => {
    if (KEYS[event.key]) held[KEYS[event.key]] = false;
    if (event.code === 'Space') held.charge = false;
  });

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
    if (event.pointerType === 'mouse' && !mouse.drag) mouse.active = true;
    if (mouse.drag) {
      mouse.drag.moved += Math.abs(event.clientX - mouse.drag.x) + Math.abs(event.clientY - mouse.drag.y);
      command('pan', { dx: event.clientX - mouse.drag.x, dy: event.clientY - mouse.drag.y, mode: mouse.drag.mode });
      mouse.drag.x = event.clientX;
      mouse.drag.y = event.clientY;
    }
  });
  canvas.addEventListener('pointerdown', event => {
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
    canvas.setPointerCapture?.(event.pointerId);
    if (event.button === 2 || event.button === 1) {
      mouse.drag = { x: event.clientX, y: event.clientY, moved: 0, mode: event.button === 2 && event.shiftKey ? 'orbit' : event.button === 2 ? 'pan' : 'orbit' };
      return;
    }
    if (!enabled) return;
    const spot = pickWorld(mouse.x, mouse.y);
    if (event.pointerType === 'touch') {
      mouse.drag = { x: event.clientX, y: event.clientY, mode: 'pan', moved: 0, tap: spot };
      return;
    }
    mouse.active = true;
    if (spot) pending.target = spot;
    held.charge = true;
    canvas.focus?.();
  });
  const release = event => {
    if (event.button === 0 || event.pointerType === 'touch') held.charge = false;
    if (event.type === 'pointerup' && mouse.drag?.tap && mouse.drag.moved < 12 && enabled) pending.target = mouse.drag.tap;
    mouse.drag = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (event.ctrlKey || event.shiftKey) command('zoom', { factor: event.deltaY > 0 ? 1.08 : 1 / 1.08 });
    else if (enabled) pending.select = cycleWeapon(event.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  controls?.querySelectorAll('[data-hold]').forEach(button => {
    const key = button.dataset.hold;
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      if (enabled) held[key] = true;
      mouse.active = false;
    });
    const up = () => { held[key] = false; };
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
  });
  controls?.querySelectorAll('[data-tap]').forEach(button => {
    button.addEventListener('click', () => {
      if (!enabled) return;
      if (button.dataset.tap === 'jump') pending.jump = true;
      if (button.dataset.tap === 'prev') pending.select = cycleWeapon(-1);
      if (button.dataset.tap === 'next') pending.select = cycleWeapon(1);
    });
  });
  const fire = controls?.querySelector('#fire');
  fire?.addEventListener('pointerdown', event => {
    event.preventDefault();
    fire.setPointerCapture?.(event.pointerId);
    if (enabled) held.charge = true;
  });
  const stop = () => { held.charge = false; };
  fire?.addEventListener('pointerup', stop);
  fire?.addEventListener('pointercancel', stop);
  fire?.addEventListener('lostpointercapture', stop);

  window.addEventListener('blur', clear);

  return {
    setEnabled(value) {
      enabled = value;
      if (!value) clear();
    },
    clear,
    mouse: () => (mouse.active ? { x: mouse.x, y: mouse.y } : null),
    // Builds this tick's input. `aim` comes from the mouse when it is in charge of aiming.
    read() {
      const input = neutralInput();
      Object.assign(input, held);
      input.jump = pending.jump;
      input.hop = pending.hop;
      input.skip = pending.skip;
      input.select = pending.select;
      input.fuse = pending.fuse;
      input.target = pending.target;
      if (mouse.active) {
        const aim = getAim(mouse.x, mouse.y);
        if (aim) {
          input.aim = aim.angle;
          if (aim.face) input.face = aim.face;
        }
      }
      pending.jump = pending.hop = pending.skip = false;
      pending.select = null;
      pending.fuse = 0;
      pending.target = null;
      return input;
    },
  };
}
