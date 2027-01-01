// The destructible island as a diorama slab: one shaded front face plus extruded contour walls.
import * as THREE from '#render/three';
import { FIELD_RANGE, FIELD_SCALE, buildWalls, createField, updateField } from '#render/terrain-field';
import { detailNoise } from '#render/shapes3d';
import { takeDirty } from '#sim/terrain';

export const SLAB = { front: 20, back: -130 };
const CHUNK = 256;

const COMMON_UNIFORMS = ['uGrass', 'uGrassLight', 'uGrassDark', 'uDirt', 'uDirtDeep', 'uStone', 'uUnder', 'uScorch', 'uRock', 'uPlank'];
const THEME_KEYS = { uGrass: 'grass', uGrassLight: 'grassLight', uGrassDark: 'grassDark', uDirt: 'dirt', uDirtDeep: 'dirtDeep', uStone: 'stone', uUnder: 'under', uScorch: 'scorch', uRock: 'rock', uPlank: 'plank' };

const PALETTE_GLSL = `
  uniform vec3 uGrass; uniform vec3 uGrassLight; uniform vec3 uGrassDark; uniform vec3 uDirt; uniform vec3 uDirtDeep;
  uniform vec3 uStone; uniform vec3 uUnder; uniform vec3 uScorch; uniform vec3 uRock; uniform vec3 uPlank;
  uniform sampler2D uNoise;
`;

const FRONT_COLOR = `
  vec2 muv = vec2(vWorld.x / uWorld.x, -vWorld.y / uWorld.y);
  vec4 fld = texture2D(uField, muv);
  float sd = (fld.r - 0.5) * 2.0 * uRange;
  float gx = texture2D(uField, muv + vec2(uTexel.x, 0.0)).r - texture2D(uField, muv - vec2(uTexel.x, 0.0)).r;
  float gy = texture2D(uField, muv + vec2(0.0, uTexel.y)).r - texture2D(uField, muv - vec2(0.0, uTexel.y)).r;
  vec2 outN = vec2(-gx, gy);
  float outLen = length(outN);
  outN = outLen > 1e-4 ? outN / outLen : vec2(0.0, 1.0);
  float depth = max(sd, 0.0);
  diffuseColor.a = clamp(0.5 + sd * 0.6, 0.0, 1.0);
  vec4 n1 = texture2D(uNoise, vWorld.xy * 0.0039);
  vec4 n2 = texture2D(uNoise, vWorld.xy * 0.0156 + vec2(0.37, 0.11));
  vec4 n3 = texture2D(uNoise, vWorld.xy * 0.0625 + vec2(0.71, 0.53));
  float up = outN.y;
  float grassDepth = (5.0 + n1.r * 7.0 + (n3.g - 0.5) * 3.0) * smoothstep(0.1, 0.62, up);
  float inGrass = smoothstep(grassDepth + 1.2, grassDepth - 0.6, depth);
  float deep = smoothstep(4.0, 60.0, depth);
  vec3 dirt = mix(uDirt, uDirtDeep, deep);
  dirt *= 0.82 + 0.34 * n1.r + 0.12 * (n2.g - 0.5);
  float strata = 0.5 + 0.5 * sin(vWorld.y * 0.05 + n1.r * 5.0);
  dirt = mix(dirt, dirt * vec3(1.14, 1.06, 0.94), smoothstep(0.55, 0.9, strata) * 0.55);
  float bigRock = smoothstep(0.84, 0.9, n1.b) * smoothstep(0.3, 0.5, n1.r);
  float pebble = smoothstep(0.86, 0.92, n2.b) * smoothstep(0.35, 0.6, n1.r);
  vec3 stoneCol = uStone * (0.75 + 0.35 * n2.r);
  dirt = mix(dirt, stoneCol * 0.82, max(bigRock * 0.9, pebble * 0.65));
  vec3 grass = mix(uGrass, uGrassDark, n2.r * 0.65);
  grass = mix(grass, uGrassLight, smoothstep(3.2, 0.0, depth) * 0.9 * (0.6 + 0.4 * n3.g));
  float under = smoothstep(-0.15, -0.55, up);
  vec3 col = mix(dirt, grass, inGrass);
  col *= mix(0.8, 1.0, smoothstep(0.0, 1.5, abs(depth - grassDepth)) + (1.0 - smoothstep(0.1, 0.62, up)));
  col = mix(col, uUnder * (0.8 + 0.4 * n2.g), under * 0.85 * smoothstep(16.0, 0.0, depth));
  col *= mix(1.0, 0.72, smoothstep(2.4, 0.0, depth) * (1.0 - inGrass));
  col = mix(col, uScorch * (0.65 + 0.6 * n2.g), clamp(fld.g * smoothstep(16.0, 1.0, depth), 0.0, 1.0) * 0.92);
  col = mix(col, uRock * (0.75 + 0.5 * n2.b) * (0.85 + 0.3 * n1.r), fld.b);
  col = mix(col, uPlank * (0.82 + 0.2 * (0.5 + 0.5 * sin(vWorld.x * 0.9 + n1.r * 8.0))) * (0.9 + 0.2 * n2.g), fld.a);
  float below = -vWorld.y - uWaterY;
  col *= mix(1.0, 0.66, smoothstep(-30.0, 0.0, below) * 0.85);
  float foam = smoothstep(5.5, 0.0, abs(below + 2.5 * sin(vWorld.x * 0.07 + uTime * 1.3)));
  col = mix(col, vec3(0.93, 0.98, 1.0), foam * 0.75 * step(-60.0, below));
  diffuseColor.rgb = col;
  float bevel = smoothstep(7.0, 0.0, depth) * 0.85;
`;

const FRONT_NORMAL = `
  vec3 bevelW = normalize(vec3(outN * 1.1, 1.0));
  normal = normalize(mix(normal, normalize(mat3(viewMatrix) * bevelW), bevel));
`;

const WALL_COLOR = `
  vec3 nw = normalize(vNW);
  vec3 wgt = pow(abs(nw) + vec3(0.001), vec3(4.0));
  wgt /= (wgt.x + wgt.y + wgt.z);
  vec4 a = texture2D(uNoise, vWorld.zy * 0.0039) * wgt.x + texture2D(uNoise, vWorld.xz * 0.0039) * wgt.y + texture2D(uNoise, vWorld.xy * 0.0039) * wgt.z;
  vec4 b = texture2D(uNoise, vWorld.zy * 0.0156 + 0.2) * wgt.x + texture2D(uNoise, vWorld.xz * 0.0156 + 0.2) * wgt.y + texture2D(uNoise, vWorld.xy * 0.0156 + 0.2) * wgt.z;
  float up = nw.y;
  float depthZ = clamp((uFront - vWorld.z) / (uFront - uBack), 0.0, 1.0);
  float topMix = smoothstep(0.34, 0.72, up);
  vec3 dirt = mix(uDirt, uDirtDeep, 0.3 + 0.5 * depthZ);
  dirt *= 0.82 + 0.34 * a.r + 0.12 * (b.g - 0.5);
  dirt = mix(dirt, uStone * (0.8 + 0.3 * b.r) * 0.82, smoothstep(0.84, 0.9, a.b) * smoothstep(0.3, 0.5, a.r) * 0.85);
  dirt *= 0.93 + 0.1 * (0.5 + 0.5 * sin(vWorld.y * 0.05 + a.r * 5.0));
  vec3 grass = mix(uGrass, uGrassDark, a.r * 0.7);
  grass = mix(grass, uGrassLight, b.g * 0.35);
  float under = smoothstep(-0.2, -0.6, up);
  vec3 col = mix(dirt, grass, topMix);
  col = mix(col, uUnder * (0.8 + 0.4 * b.g), under * 0.85);
  col *= mix(1.0, 0.62, smoothstep(0.1, 1.0, depthZ));
  col = mix(col, uScorch * (0.65 + 0.6 * b.g), clamp(vMat.x * 1.4, 0.0, 1.0) * 0.92);
  col = mix(col, uRock * (0.75 + 0.5 * b.b), vMat.y);
  col = mix(col, uPlank * (0.82 + 0.2 * (0.5 + 0.5 * sin(vWorld.x * 0.9 + a.r * 8.0))), vMat.z);
  diffuseColor.rgb = col;
`;

export function createTerrainView({ width, height, theme, anisotropy = 4 }) {
  const group = new THREE.Group();
  const noise = detailNoise(256, 7);
  noise.anisotropy = Math.min(8, anisotropy);
  const field = createField(width, height);
  const fieldTexture = new THREE.DataTexture(field.data, field.fw, field.fh, THREE.RGBAFormat);
  fieldTexture.magFilter = THREE.LinearFilter;
  fieldTexture.minFilter = THREE.LinearFilter;
  fieldTexture.generateMipmaps = false;
  fieldTexture.wrapS = THREE.ClampToEdgeWrapping;
  fieldTexture.wrapT = THREE.ClampToEdgeWrapping;

  const palette = {};
  for (const name of COMMON_UNIFORMS) palette[name] = { value: new THREE.Color() };
  const frontUniforms = {
    uField: { value: fieldTexture }, uNoise: { value: noise },
    uWorld: { value: new THREE.Vector2(field.fw * FIELD_SCALE, field.fh * FIELD_SCALE) },
    uTexel: { value: new THREE.Vector2(1 / field.fw, 1 / field.fh) }, uRange: { value: FIELD_RANGE }, uWaterY: { value: 760 }, uTime: { value: 0 }, ...palette,
  };
  const wallUniforms = { uNoise: { value: noise }, uFront: { value: SLAB.front }, uBack: { value: SLAB.back }, ...palette };

  const frontMaterial = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0, alphaTest: 0.5, alphaToCoverage: true });
  frontMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, frontUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; uniform sampler2D uField; uniform vec2 uWorld; uniform vec2 uTexel; uniform float uRange; uniform float uWaterY; uniform float uTime;
        ${PALETTE_GLSL}`)
      .replace('#include <color_fragment>', FRONT_COLOR)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRONT_NORMAL}`);
  };
  frontMaterial.customProgramCacheKey = () => 'worms-terrain-front-1';

  const wallMaterial = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  wallMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, wallUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat; varying vec3 vWorld; varying vec3 vNW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vNW = normal; vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMat; varying vec3 vWorld; varying vec3 vNW; uniform float uFront; uniform float uBack;
        ${PALETTE_GLSL}`)
      .replace('#include <color_fragment>', WALL_COLOR);
  };
  wallMaterial.customProgramCacheKey = () => 'worms-terrain-wall-1';

  const face = new THREE.Mesh(new THREE.PlaneGeometry(field.fw * FIELD_SCALE, field.fh * FIELD_SCALE), frontMaterial);
  face.position.set((field.fw * FIELD_SCALE) / 2, -(field.fh * FIELD_SCALE) / 2, SLAB.front);
  face.receiveShadow = true;
  face.frustumCulled = false;
  group.add(face);

  const chunks = new Map();
  const chunkColumns = Math.ceil(width / CHUNK);
  const chunkRows = Math.ceil(height / CHUNK);

  function buildChunk(mask, cx, cy) {
    const key = cy * chunkColumns + cx;
    const walls = buildWalls(mask, width, height, { x0: cx * CHUNK, y0: cy * CHUNK, x1: (cx + 1) * CHUNK, y1: (cy + 1) * CHUNK }, SLAB);
    let mesh = chunks.get(key);
    if (!walls.positions.length) {
      if (mesh) {
        group.remove(mesh);
        mesh.geometry.dispose();
        chunks.delete(key);
      }
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(walls.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(walls.normals, 3));
    geometry.setAttribute('aMat', new THREE.BufferAttribute(walls.materials, 3));
    geometry.computeBoundingSphere();
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    } else {
      mesh = new THREE.Mesh(geometry, wallMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      chunks.set(key, mesh);
    }
  }

  function uploadField() {
    fieldTexture.needsUpdate = true;
  }

  return {
    group,
    field,
    setTheme(theme) {
      for (const [uniform, key] of Object.entries(THEME_KEYS)) palette[uniform].value.set(theme.terrain[key]);
    },
    setWater(y) { frontUniforms.uWaterY.value = y; },
    tick(time) { frontUniforms.uTime.value = time; },
    setShadows(enabled) {
      for (const mesh of chunks.values()) mesh.castShadow = enabled;
    },
    // Full rebuild for a new battlefield.
    reset(terrain) {
      updateField(field, terrain.cells, null);
      uploadField();
      takeDirty(terrain);
      for (const mesh of chunks.values()) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
      chunks.clear();
      for (let cy = 0; cy < chunkRows; cy++) for (let cx = 0; cx < chunkColumns; cx++) buildChunk(terrain.cells, cx, cy);
    },
    // Applies whatever the simulation changed since the last call. Returns the changed rectangle (mask units) or null.
    sync(terrain) {
      const dirty = terrain.dirty;
      if (!dirty) return null;
      takeDirty(terrain);
      updateField(field, terrain.cells, dirty);
      uploadField();
      const pad = 6;
      const x0 = Math.max(0, Math.floor((dirty.x0 - pad) / CHUNK));
      const x1 = Math.min(chunkColumns - 1, Math.floor((dirty.x1 + pad) / CHUNK));
      const y0 = Math.max(0, Math.floor((dirty.y0 - pad) / CHUNK));
      const y1 = Math.min(chunkRows - 1, Math.floor((dirty.y1 + pad) / CHUNK));
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) buildChunk(terrain.cells, cx, cy);
      return dirty;
    },
    dispose() {
      for (const mesh of chunks.values()) mesh.geometry.dispose();
      face.geometry.dispose();
      frontMaterial.dispose();
      wallMaterial.dispose();
      fieldTexture.dispose();
      noise.dispose();
    },
  };
}
