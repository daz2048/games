// Decides where the camera should look, shared by the 3D and the 2D views.
export function createDirector() {
  const state = { impact: null, impactAge: 99 };
  return {
    reset() {
      state.impact = null;
      state.impactAge = 99;
    },
    tick(dt) {
      state.impactAge += dt;
    },
    event(event, rig) {
      if (event.type === 'explosion') {
        state.impact = { x: event.x, y: event.y };
        state.impactAge = 0;
        rig.kick(Math.min(1, event.radius / 90));
      }
    },
    direct(match, rig, mode) {
      if (!match || mode === 'free') return;
      const t = match.turn;
      if (mode === 'overview' || t.phase === 'result') {
        rig.look(match.terrain.w / 2, -match.waterY * 0.55, 9999);
        return;
      }
      if (rig.holding) return;
      const worm = match.worms[t.worm];
      const lead = match.projectiles.find(p => p.wait <= 0 && p.type !== 'mine') ?? null;
      if (lead) {
        const speed = Math.hypot(lead.vx, lead.vy);
        rig.look(lead.x, -lead.y, 380 + Math.min(260, speed * 0.45));
      } else if (state.impact && state.impactAge < 1.5) {
        rig.look(state.impact.x, -state.impact.y, 360);
      } else if (worm) {
        rig.look(worm.x, -worm.y + 12, 330);
      }
    },
  };
}
