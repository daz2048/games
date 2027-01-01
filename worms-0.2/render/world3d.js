// Everything around the island: sky dome, sun, distant ridges, clouds, the sea and the lights.
import * as THREE from '#render/three';
import { canvasTexture, random } from '#render/shapes3d';

const SEA_VERTEX = `
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const SEA_FRAGMENT = `
  uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uSky; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uKind;
  varying vec3 vWorld;
  #include <fog_pars_fragment>
  float wave(vec2 p, vec2 d, float f, float s) { return sin(dot(p, d) * f + uTime * s); }
  void main() {
    vec2 p = vWorld.xz;
    float h = wave(p, vec2(0.9, 0.4), 0.05, 1.1) + wave(p, vec2(-0.4, 0.9), 0.083, 0.9) * 0.6 + wave(p, vec2(0.7, -0.7), 0.17, 1.7) * 0.3;
    float dx = cos(dot(p, vec2(0.9, 0.4)) * 0.05 + uTime * 1.1) * 0.05 * 0.9 + cos(dot(p, vec2(-0.4, 0.9)) * 0.083 + uTime * 0.9) * 0.083 * -0.4 * 0.6
      + cos(dot(p, vec2(0.7, -0.7)) * 0.17 + uTime * 1.7) * 0.17 * 0.7 * 0.3;
    float dz = cos(dot(p, vec2(0.9, 0.4)) * 0.05 + uTime * 1.1) * 0.05 * 0.4 + cos(dot(p, vec2(-0.4, 0.9)) * 0.083 + uTime * 0.9) * 0.083 * 0.9 * 0.6
      + cos(dot(p, vec2(0.7, -0.7)) * 0.17 + uTime * 1.7) * 0.17 * -0.7 * 0.3;
    vec3 n = normalize(vec3(-dx * 7.0, 1.0, -dz * 7.0));
    vec3 view = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(n, view), 0.0), 4.0);
    vec3 col;
    if (uKind > 1.5) {
      col = mix(uDeep, uShallow, 0.08 + 0.06 * sin(h * 1.2 + uTime * 0.25));
      col += uFoam * pow(fres, 3.0) * 0.11 + uFoam * smoothstep(1.55, 1.95, h) * 0.04;
    } else if (uKind > 0.5) {
      float flow = 0.5 + 0.5 * sin(p.x * 0.03 + h * 0.8 + uTime * 0.4) * sin(p.y * 0.025 - uTime * 0.3 + h);
      col = mix(uDeep, uShallow, smoothstep(0.15, 0.9, flow));
      float crust = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(p.x * 0.05 + uTime * 0.1) * sin(p.y * 0.06 - h * 0.5));
      col = mix(col, uDeep * 0.22, crust * 0.7);
      col += uFoam * pow(max(0.0, flow - 0.68), 2.0) * 1.1;
      col *= 1.25;
    } else {
      vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 1.0, 0.45 + h * 0.08));
      col = mix(base, uSky, fres * 0.6);
      float spec = pow(max(dot(reflect(-uSunDir, n), view), 0.0), 90.0);
      col += uSunColor * spec * 1.4;
      float crest = smoothstep(1.35, 1.9, h);
      col = mix(col, uFoam, crest * 0.35);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

const CURTAIN_FRAGMENT = `
  uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uTop;
  varying vec3 vWorld;
  #include <fog_pars_fragment>
  void main() {
    float depth = clamp((uTop - vWorld.y) / 260.0, 0.0, 1.0);
    vec3 col = mix(uShallow * 0.85, uDeep * 0.5, pow(depth, 0.6));
    float caustic = sin(vWorld.x * 0.11 + uTime * 0.8 + sin(vWorld.y * 0.07 + uTime * 0.6) * 2.0) * sin(vWorld.x * 0.05 - uTime * 0.5 + vWorld.y * 0.09);
    col += uShallow * smoothstep(0.55, 1.0, caustic) * (1.0 - depth) * 0.35;
    float alpha = mix(0.5, 0.94, pow(depth, 0.5));
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

const SKY_VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SKY_FRAGMENT = `
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uDisc;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uBottom, uMid, smoothstep(-0.08, 0.22, h));
    col = mix(col, uTop, smoothstep(0.18, 0.85, h));
    float s = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(s, 6.0) * 0.18 + pow(s, 40.0) * 0.22);
    col = mix(col, uDisc, smoothstep(0.9993, 0.9997, s));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function ridge(seed, count, width, peak, base, sharp = 1) {
  const rand = random(seed);
  const phases = [rand() * 6, rand() * 6, rand() * 6, rand() * 6];
  const heights = [];
  for (let i = 0; i <= count; i++) {
    const x = (i / count) * width;
    const broad = 0.5 + 0.28 * Math.sin(x / 520 + phases[0]) + 0.17 * Math.sin(x / 210 + phases[1]);
    const jag = 0.09 * Math.sin(x / 90 + phases[2]) + 0.05 * Math.sin(x / 41 + phases[3]);
    const peaks = Math.pow(Math.max(0, broad + jag), 1.25 * sharp);
    heights.push(base + peaks * peak);
  }
  return heights;
}

export function createWorld({ scene, width, waterY, theme }) {
  const root = new THREE.Group();
  scene.add(root);
  const uniforms = {
    sky: {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uDisc: { value: new THREE.Color() },
    },
    sea: {
      ...THREE.UniformsLib.fog,
      uTime: { value: 0 }, uShallow: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
      uSky: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uKind: { value: 0 },
    },
    curtain: { ...THREE.UniformsLib.fog, uTime: { value: 0 }, uShallow: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uTop: { value: -waterY } },
  };

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(6500, 32, 16),
    new THREE.ShaderMaterial({ uniforms: uniforms.sky, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  root.add(sky);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(20000, 14000, 1, 1),
    new THREE.ShaderMaterial({ uniforms: uniforms.sea, vertexShader: SEA_VERTEX, fragmentShader: SEA_FRAGMENT, fog: true }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(width / 2, -waterY, -5000);
  sea.frustumCulled = false;
  root.add(sea);

  const curtain = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 6000, 1400),
    new THREE.ShaderMaterial({ uniforms: uniforms.curtain, vertexShader: SEA_VERTEX, fragmentShader: CURTAIN_FRAGMENT, transparent: true, depthWrite: false, fog: true }),
  );
  curtain.position.set(width / 2, -waterY - 700, 34);
  curtain.renderOrder = 8;
  curtain.frustumCulled = false;
  root.add(curtain);

  // Distant ridges: silhouettes at increasing distance with a lit crest, tinted by the fog.
  const ridges = [];
  const layers = [
    { z: -1500, peak: 520, base: 60, seed: 3, sharp: 1.1 },
    { z: -2500, peak: 760, base: 110, seed: 9, sharp: 1 },
    { z: -3700, peak: 980, base: 150, seed: 21, sharp: 0.9 },
    { z: -5200, peak: 1200, base: 200, seed: 33, sharp: 0.8 },
  ];
  const span = width + 11000;
  layers.forEach(layer => {
    const count = 220;
    const heights = ridge(layer.seed, count, span, layer.peak, layer.base, layer.sharp);
    const positions = [];
    const colors = [];
    const indices = [];
    for (let i = 0; i <= count; i++) {
      const x = -5500 + (i / count) * span;
      const top = -waterY + heights[i];
      const mid = -waterY + heights[i] * 0.55;
      positions.push(x, top, layer.z, x, mid, layer.z, x, -waterY - 40, layer.z);
      colors.push(1, 1, 1, 1, 1, 1, 1, 1, 1);
      if (i < count) {
        const a = i * 3;
        indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    root.add(mesh);
    ridges.push(mesh);
  });

  const cloudTexture = canvasTexture(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rand = random(5);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.16 + rand() * 0.68);
      const y = h * (0.45 + (rand() - 0.5) * 0.3);
      const r = 14 + rand() * 24;
      const fill = g.createRadialGradient(x, y, 0, x, y, r);
      fill.addColorStop(0, 'rgba(255,255,255,0.9)');
      fill.addColorStop(0.6, 'rgba(255,255,255,0.45)');
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fill;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const clouds = [];
  const cloudMaterial = new THREE.SpriteMaterial({ map: cloudTexture, transparent: true, depthWrite: false, fog: true, opacity: 0.9 });
  const rand = random(12);
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(cloudMaterial);
    const depth = -1200 - rand() * 3200;
    const size = 700 + rand() * 900;
    sprite.scale.set(size, size * 0.5, 1);
    sprite.position.set(-3000 + rand() * (width + 6000), 260 + rand() * 620 - waterY * 0.4, depth);
    sprite.userData.speed = 4 + rand() * 7;
    root.add(sprite);
    clouds.push(sprite);
  }

  // Night sky, aurora, a rising Earth and a volcano, switched on by the theme.
  const extras = new THREE.Group();
  root.add(extras);
  const starPositions = [];
  const starRand = random(77);
  for (let i = 0; i < 900; i++) {
    const a = starRand() * Math.PI * 2;
    const y = 0.05 + starRand() * 0.95;
    const r = Math.sqrt(1 - y * y);
    starPositions.push(Math.cos(a) * r * 6000, y * 6000, Math.sin(a) * r * 6000);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, color: 0xffffff, transparent: true, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  extras.add(stars);

  const auroraUniforms = { uTime: { value: 0 } };
  const aurora = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 1100, 60, 1),
    new THREE.ShaderMaterial({
      uniforms: auroraUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying vec2 vUv; uniform float uTime;
        void main() { vUv = uv; vec3 p = position; p.y += sin(p.x * 0.0016 + uTime * 0.35) * 150.0 + sin(p.x * 0.004 - uTime * 0.6) * 60.0;
          p.z += sin(p.x * 0.0021 + uTime * 0.2) * 300.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        void main() { float band = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          float ray = 0.55 + 0.45 * sin(vUv.x * 90.0 + uTime * 0.8) * sin(vUv.x * 33.0 - uTime * 0.5);
          vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.45, 0.35, 1.0), smoothstep(0.25, 0.95, vUv.y) + 0.3 * sin(vUv.x * 6.0 + uTime * 0.2));
          gl_FragColor = vec4(col * band * ray * 0.55, 1.0); }`,
    }),
  );
  aurora.position.set(width / 2, 1500, -4200);
  aurora.renderOrder = -8;
  aurora.frustumCulled = false;
  extras.add(aurora);

  const earthTexture = canvasTexture(256, 256, (g, w, h) => {
    const rand = random(41);
    const ocean = g.createRadialGradient(w * 0.4, h * 0.38, 4, w / 2, h / 2, w / 2);
    ocean.addColorStop(0, '#6fc3ff');
    ocean.addColorStop(0.7, '#1f6fd0');
    ocean.addColorStop(1, '#0b2f7a');
    g.fillStyle = ocean;
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.clip();
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 3 ? '#4f9c52' : '#c8b46a';
      g.beginPath(); g.ellipse(w * (0.2 + rand() * 0.6), h * (0.2 + rand() * 0.6), 14 + rand() * 30, 8 + rand() * 16, rand() * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.ellipse(w * rand(), h * rand(), 16 + rand() * 30, 4 + rand() * 7, rand() * 3, 0, Math.PI * 2); g.fill();
    }
    const shade = g.createRadialGradient(w * 0.35, h * 0.35, 10, w / 2, h / 2, w / 2);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,20,0.55)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    g.restore();
  });
  const earth = new THREE.Sprite(new THREE.SpriteMaterial({ map: earthTexture, fog: false, depthWrite: false }));
  earth.scale.set(1100, 1100, 1);
  earth.position.set(width * 0.22, 1700, -5200);
  earth.renderOrder = -7;
  extras.add(earth);

  const volcano = new THREE.Group();
  const coneGeometry = new THREE.ConeGeometry(1500, 1300, 28, 1, true);
  const coneColors = [];
  for (let i = 0; i < coneGeometry.attributes.position.count; i++) {
    const y = coneGeometry.attributes.position.getY(i);
    const top = y > 0;
    coneColors.push(top ? 0.62 : 0.2, top ? 0.26 : 0.1, top ? 0.14 : 0.08);
  }
  coneGeometry.setAttribute('color', new THREE.Float32BufferAttribute(coneColors, 3));
  const cone = new THREE.Mesh(coneGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
  volcano.add(cone);
  const crater = new THREE.Mesh(new THREE.CircleGeometry(230, 24), new THREE.MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
  crater.rotation.x = -Math.PI / 2;
  crater.position.y = 640;
  volcano.add(crater);
  volcano.position.set(width * 0.64, -waterY + 560, -2600);
  extras.add(volcano);

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x446633, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.4;
  Object.assign(sun.shadow.camera, { near: 50, far: 2600 });
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(hemisphere, sun, sun.target, rim);
  const sunOffset = new THREE.Vector3();

  const api = {
    sun,
    setTheme(next) {
      theme = next;
      uniforms.sky.uTop.value.set(next.sky.top);
      uniforms.sky.uMid.value.set(next.sky.mid);
      uniforms.sky.uBottom.value.set(next.sky.bottom);
      uniforms.sky.uDisc.value.set(next.sun.disc);
      uniforms.sky.uSunColor.value.set(next.sun.color).multiplyScalar(0.8);
      sunOffset.set(...next.sun.position);
      const dir = sunOffset.clone().normalize();
      uniforms.sky.uSunDir.value.copy(dir);
      uniforms.sea.uSunDir.value.copy(dir);
      uniforms.sea.uSunColor.value.set(next.sun.color);
      uniforms.sea.uShallow.value.set(next.water.shallow);
      uniforms.sea.uDeep.value.set(next.water.deep);
      uniforms.sea.uFoam.value.set(next.water.foam);
      uniforms.sea.uSky.value.set(next.water.sky);
      uniforms.curtain.uShallow.value.set(next.water.shallow);
      uniforms.curtain.uDeep.value.set(next.water.deep);
      uniforms.sea.uKind.value = next.water.kind === 'lava' ? 1 : next.water.kind === 'void' ? 2 : 0;
      stars.visible = Boolean(next.stars);
      starMaterial.opacity = Math.min(1, (next.stars ?? 0) * 0.9);
      aurora.visible = Boolean(next.aurora);
      earth.visible = Boolean(next.earth);
      volcano.visible = Boolean(next.volcano);
      cloudMaterial.opacity = next.clouds === 0x000000 ? 0 : 0.9;
      scene.fog = new THREE.Fog(next.fog.color, next.fog.near, next.fog.far);
      sun.color.set(next.sun.color);
      sun.intensity = next.sun.power;
      rim.color.set(next.rim.color);
      rim.intensity = next.rim.power;
      rim.position.set(300, 260, -500);
      hemisphere.color.set(next.hemi.sky);
      hemisphere.groundColor.set(next.hemi.ground);
      hemisphere.intensity = next.hemi.power;
      cloudMaterial.color.set(next.clouds);
      ridges.forEach((mesh, i) => {
        const tint = new THREE.Color(next.mountains[Math.min(i, next.mountains.length - 1)]);
        const colors = mesh.geometry.attributes.color;
        for (let v = 0; v < colors.count; v++) {
          const shade = [1.22, 0.95, 0.66][v % 3];
          colors.setXYZ(v, tint.r * shade, tint.g * shade, tint.b * shade);
        }
        colors.needsUpdate = true;
      });
      return next;
    },
    setWaterLevel(y) {
      sea.position.y = -y;
      curtain.position.y = -y - 700;
      volcano.position.y = -y + 560;
      uniforms.curtain.uTop.value = -y;
    },
    update(dt, camera, focus, wind = 0) {
      uniforms.sea.uTime.value += dt;
      uniforms.curtain.uTime.value += dt;
      auroraUniforms.uTime.value += dt;
      sky.position.copy(camera.position);
      for (const cloud of clouds) {
        cloud.position.x += (cloud.userData.speed + wind * 3) * dt;
        if (cloud.position.x > width + 3600) cloud.position.x = -3600;
        if (cloud.position.x < -3700) cloud.position.x = width + 3500;
      }
      // The shadow frustum follows what the camera is looking at.
      const reach = focus.reach ?? 700;
      sun.position.set(focus.x + sunOffset.x, focus.y + sunOffset.y, sunOffset.z);
      sun.target.position.set(focus.x, focus.y, 0);
      const cam = sun.shadow.camera;
      cam.left = -reach;
      cam.right = reach;
      cam.top = reach * 0.7;
      cam.bottom = -reach * 0.7;
      cam.updateProjectionMatrix();
      sun.target.updateMatrixWorld();
    },
    dispose() {
      root.traverse(object => {
        object.geometry?.dispose();
        if (object.material && object.material !== cloudMaterial) object.material.dispose();
      });
      cloudMaterial.dispose();
      cloudTexture.dispose();
      scene.remove(root, hemisphere, sun, sun.target, rim);
      for (const light of [hemisphere, sun, rim]) light.dispose?.();
    },
  };
  api.setTheme(theme);
  return api;
}
