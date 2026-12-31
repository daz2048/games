// Camera state machine, free of Three.js so it can be tested. World space: x right, y up, the play
// plane at z = 0. `height` is how much of the plane fits vertically.
export const FOV = 32;
export const TAN_HALF_FOV = Math.tan((FOV * Math.PI) / 360);

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export function createRig({ width, waterY, aspect = 16 / 9, minHeight = 170 }) {
  const bounds = { x0: 0, x1: width, y0: -(waterY + 150), y1: 480 };
  const state = { x: width / 2, y: -waterY / 2, height: 520, yaw: 0, pitch: 0.1, shake: 0 };
  const target = { x: state.x, y: state.y, height: state.height };
  const user = { yaw: 0, pitch: 0 };
  let hold = 0;
  let time = 0;

  const limits = () => {
    const maxHeight = Math.min((bounds.x1 - bounds.x0) / aspect, bounds.y1 - bounds.y0) * 1.04;
    return { minHeight, maxHeight: Math.max(minHeight + 1, maxHeight) };
  };

  function fit(x, y, height) {
    const { minHeight, maxHeight } = limits();
    const h = clamp(height, minHeight, maxHeight);
    const halfW = (h * aspect) / 2;
    const halfH = h / 2;
    const cx = bounds.x1 - bounds.x0 <= halfW * 2 ? (bounds.x0 + bounds.x1) / 2 : clamp(x, bounds.x0 + halfW, bounds.x1 - halfW);
    const cy = bounds.y1 - bounds.y0 <= halfH * 2 ? (bounds.y0 + bounds.y1) / 2 : clamp(y, bounds.y0 + halfH, bounds.y1 - halfH);
    return { x: cx, y: cy, height: h };
  }

  return {
    state,
    target,
    get bounds() { return bounds; },
    setAspect(next) { aspect = next; },
    setWorld(nextWidth, nextWaterY) {
      bounds.x1 = nextWidth;
      bounds.y0 = -(nextWaterY + 150);
    },
    // Points the camera at something; `snap` jumps there at once.
    look(x, y, height = target.height, snap = false) {
      Object.assign(target, fit(x, y, height));
      if (snap) {
        Object.assign(state, target);
        hold = 0;
      }
    },
    // Keeps the camera where it is for a moment (after a blast, say) before it follows again.
    hold(seconds) { hold = Math.max(hold, seconds); },
    get holding() { return hold > 0; },
    pan(dx, dy) {
      Object.assign(target, fit(target.x + dx, target.y + dy, target.height));
      hold = Math.max(hold, 1.2);
    },
    zoom(factor) {
      Object.assign(target, fit(target.x, target.y, target.height * factor));
      hold = Math.max(hold, 1.2);
    },
    orbit(dyaw, dpitch) {
      user.yaw = clamp(user.yaw + dyaw, -0.62, 0.62);
      user.pitch = clamp(user.pitch + dpitch, -0.18, 0.5);
    },
    resetOrbit() { user.yaw = 0; user.pitch = 0; },
    kick(amount) { state.shake = Math.min(1, state.shake + amount); },
    update(dt, { reduced = false, sway = true } = {}) {
      time += dt;
      hold = Math.max(0, hold - dt);
      const fast = reduced ? 8 : 3.6;
      const next = fit(target.x, target.y, target.height);
      state.x += (next.x - state.x) * ease(fast, dt);
      state.y += (next.y - state.y) * ease(fast, dt);
      state.height += (next.height - state.height) * ease(reduced ? 8 : 2.4, dt);
      const fixed = fit(state.x, state.y, state.height);
      state.x = fixed.x;
      state.y = fixed.y;
      state.height = fixed.height;
      state.shake = Math.max(0, state.shake - dt * 1.9);
      const calm = reduced || !sway;
      state.yaw += ((calm ? 0 : Math.sin(time * 0.21) * 0.035) + user.yaw - state.yaw) * ease(3, dt);
      state.pitch += ((calm ? 0.1 : 0.1 + Math.sin(time * 0.17) * 0.012) + user.pitch - state.pitch) * ease(3, dt);
      return state;
    },
    // The offsets to add to the camera for the current shake (zero when `reduced`).
    shakeOffset(reduced = false) {
      if (reduced || state.shake <= 0) return { x: 0, y: 0 };
      const power = state.shake * state.shake * 22;
      return { x: Math.sin(time * 61) * power, y: Math.cos(time * 73) * power };
    },
    distance: () => state.height / (2 * TAN_HALF_FOV),
  };
}
