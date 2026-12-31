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
  uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uSky; uniform vec3 uSunDir; uniform vec3 uSunColor;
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
    float fres = pow(1.0 - max(dot(n, view), 0.0), 3.0);
    vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 1.0, 0.45 + h * 0.08));
    vec3 col = mix(base, uSky, fres * 0.85);
    float spec = pow(max(dot(reflect(-uSunDir, n), view), 0.0), 90.0);
    col += uSunColor * spec * 1.4;
    float crest = smoothstep(1.35, 1.9, h);
    col = mix(col, uFoam, crest * 0.35);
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

function ridge(seed, count, width, peak, base) {
  const rand = random(seed);
  const phases = [rand() * 6, rand() * 6, rand() * 6];
  const heights = [];
  for (let i = 0; i <= count; i++) {
    const x = (i / count) * width;
    const v = 0.5 + 0.28 * Math.sin(x / 520 + phases[0]) + 0.17 * Math.sin(x / 210 + phases[1]) + 0.08 * Math.sin(x / 90 + phases[2]);
    heights.push(base + Math.pow(Math.max(0, v), 1.4) * peak);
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
      uSky: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() },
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

  // Distant ridges: flat silhouettes at increasing distance, tinted by the fog.
  const ridges = [];
  const layers = [
    { z: -1500, peak: 520, base: 60, seed: 3 },
    { z: -2600, peak: 760, base: 120, seed: 9 },
    { z: -4000, peak: 980, base: 160, seed: 21 },
  ];
  const span = width + 9000;
  layers.forEach((layer, k) => {
    const count = 160;
    const heights = ridge(layer.seed, count, span, layer.peak, layer.base);
    const positions = [];
    const colors = [];
    const indices = [];
    for (let i = 0; i <= count; i++) {
      const x = -4500 + (i / count) * span;
      positions.push(x, -waterY + heights[i], layer.z, x, -waterY - 40, layer.z);
      colors.push(1, 1, 1, 0.8, 0.8, 0.8);
      if (i < count) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    root.add(mesh);
    ridges.push(mesh);
    void k;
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
        const tint = new THREE.Color(next.mountains[i % next.mountains.length]);
        const colors = mesh.geometry.attributes.color;
        for (let v = 0; v < colors.count; v++) {
          const shade = v % 2 === 0 ? 1.05 : 0.7;
          colors.setXYZ(v, tint.r * shade, tint.g * shade, tint.b * shade);
        }
        colors.needsUpdate = true;
      });
      return next;
    },
    setWaterLevel(y) {
      sea.position.y = -y;
      curtain.position.y = -y - 700;
      uniforms.curtain.uTop.value = -y;
    },
    update(dt, camera, focus, wind = 0) {
      uniforms.sea.uTime.value += dt;
      uniforms.curtain.uTime.value += dt;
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
    },
  };
  api.setTheme(theme);
  return api;
}
