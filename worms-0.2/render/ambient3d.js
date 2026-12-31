// Drifting life in the air: seeds, fireflies, dust, snow and embers, kept in a box around the camera.
import * as THREE from '#render/three';

const KINDS = {
  seed: { count: 70, size: 3.2, color: 0xffffff, alpha: 0.75, fall: -6, sway: 14, additive: false },
  firefly: { count: 60, size: 4.4, color: 0xf2ff7a, alpha: 0.95, fall: 0, sway: 22, additive: true, pulse: true },
  dust: { count: 90, size: 2.6, color: 0xe8cfa0, alpha: 0.45, fall: -3, sway: 10, additive: false },
  snow: { count: 260, size: 3.4, color: 0xffffff, alpha: 0.9, fall: 38, sway: 16, additive: false },
  ember: { count: 140, size: 3.2, color: 0xffa040, alpha: 1, fall: -46, sway: 20, additive: true },
};

export function createAmbient({ scene, theme }) {
  const kind = KINDS[theme.drift] ?? KINDS.seed;
  const count = kind.count;
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const tone = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  const size = new THREE.BufferAttribute(new Float32Array(count), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('tone', tone);
  geometry.setAttribute('size', size);
  const scale = { value: 1000 };
  const material = new THREE.ShaderMaterial({
    uniforms: { scale }, transparent: true, depthWrite: false, fog: false,
    blending: kind.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 tone; attribute float size; uniform float scale; varying vec4 vTone;
      void main() { vTone = tone; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec4 vTone;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vTone.rgb, vTone.a * smoothstep(1.0, 0.1, d)); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
  const color = new THREE.Color(kind.color);
  const items = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), phase: Math.random() * 6.28, speed: 0.6 + Math.random() * 0.8 }));
  let time = 0;

  return {
    setScale(heightPx, fov) {
      scale.value = heightPx / (2 * Math.tan((fov * Math.PI) / 360));
    },
    update(dt, focus, wind, calm) {
      time += dt;
      const halfW = focus.width * 0.62;
      const halfH = focus.height * 0.62;
      for (let i = 0; i < count; i++) {
        const p = items[i];
        const drift = calm ? 0.25 : 1;
        p.y += ((-kind.fall * p.speed) / (halfH * 2)) * dt * drift;
        p.x += (((wind * 6 + Math.sin(time * 0.7 + p.phase) * kind.sway * 0.4) * p.speed) / (halfW * 2)) * dt * drift;
        p.x -= Math.floor(p.x);
        p.y -= Math.floor(p.y);
        const x = focus.x + (p.x - 0.5) * halfW * 2;
        const y = focus.y + (p.y - 0.5) * halfH * 2;
        const z = -260 + p.z * 330;
        position.setXYZ(i, x + Math.sin(time * 1.1 + p.phase) * kind.sway * 0.3, y, z);
        const pulse = kind.pulse ? 0.45 + 0.55 * Math.sin(time * 2.2 + p.phase * 3) ** 2 : 1;
        tone.setXYZW(i, color.r, color.g, color.b, kind.alpha * pulse * (calm ? 0.6 : 1));
        size.array[i] = kind.size * (0.7 + p.speed * 0.4);
      }
      position.needsUpdate = true;
      tone.needsUpdate = true;
      size.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(points);
    },
  };
}
