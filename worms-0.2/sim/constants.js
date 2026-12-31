// Tunable numbers shared by the simulation. Units are world units (a wormling is 18 across) and seconds.
export const DT = 1 / 60;
export const GRAVITY = 520;
export const TERMINAL_SPEED = 720;

export const WORM = {
  radius: 9,
  hp: 100,
  walkSpeed: 58,
  jumpSpeed: 240,
  jumpForward: 64,
  hopSpeed: 300,
  hopBack: 46,
  stepPerUnit: 1.25,
  maxDrop: 7,
  fallThreshold: 300,
  fallDamage: 0.12,
  restitution: 0.28,
  groundFriction: 9,
  iceFriction: 0.8,
  airDrag: 0.02,
};

export const TURN = {
  time: 45,
  ready: 1,
  retreat: 4,
  settleStill: 0.5,
  settleMax: 9,
  charge: 1.6,
  suddenDeathRise: 14,
};

export const WIND_MAX = 5;
export const CHARGE_MIN_SPEED = 0.12;
