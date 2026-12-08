/* ===== 76. 3D SCENE LAYER (RTT + SKY + LIGHT/FOG + GRASS + GLB + 3D CAM) ===== */
(function () {
  const panel = () => document.getElementById('world3dPanel');
  const CHUNK_SIZE = 14, GRID_RAD = 2;
  const QUAL = {
    low:  { maxRt: 640,  perChunk: 220,  shadow: 512 },
    med:  { maxRt: 960,  perChunk: 560,  shadow: 1024 },
    high: { maxRt: 1280, perChunk: 1050, shadow: 1024 }
  };
  const states = new Map(); // layerId -> runtime state
  const scenePacks = new Map(); // packId -> loaded pack record
  const FALLBACK_SKY_FRAG = `
    uniform vec3 uSunDir, uZenithCol, uHorizonCol, uSunCol, uGroundCol;
    varying vec3 vDir;
    void main() {
      vec3 dir = normalize(vDir);
      vec3 sky = dir.y >= 0.0
        ? mix(uHorizonCol, uZenithCol, pow(clamp(dir.y, 0.0, 1.0), 0.55))
        : mix(uHorizonCol, uGroundCol, clamp(-dir.y * 4.0, 0.0, 1.0));
      float d = max(dot(dir, normalize(uSunDir)), 0.0);
      sky += uSunCol * (pow(d, 16.0) * 0.45 + smoothstep(0.997, 0.999, d) * 1.5);
      gl_FragColor = vec4(sky, 1.0);
    }
  `;
  const FALLBACK_GRASS_COLOR = `
    diffuseColor.rgb *= mix(vec3(0.22, 0.28, 0.16), vec3(1.12, 1.15, 0.98), smoothstep(0.0, 0.9, vGrassH));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.88, 1.24), uNight * 0.65);
  `;
  const FALLBACK_FOG_FRAG = `
    float _fd = max(0.0, length(vW3dPos - cameraPosition) - 10.0) * uFogDensity;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, clamp(1.0 - exp(-(_fd * _fd)), 0.0, 1.0));
  `;
  function activePack(layer) {
    const pid = (layer && layer.w3d_packId) || 'aerial-field';
    return scenePacks.get(pid) || null;
  }
  function defaultQual(layer) {
    const pk = activePack(layer);
    return (layer && layer.w3d_quality) || (pk && pk.quality) || (window.kfPacks ? kfPacks.getAutoQuality() : 'med');
  }
  const ui = { tab: 'sky', camTab: 'cam', gizmo: 'orbit', inputs: [] };
  let glbInput = null, gizmoEl = null, gizmoCt = null, camGizmoCt = null, activeGizmoDrag = null, pinchDist = 0, contactShadowTex = null;

  /* ---- Seeded RNG + Procedural Ground Texture ---- */
  function mulberry(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function makeGroundTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2c3b20'; g.fillRect(0, 0, 256, 256);
    const rng = mulberry(1337);
    for (let i = 0; i < 3200; i++) {
      const v = Math.floor(rng() * 30);
      const dry = rng() > 0.78 ? 14 : 0;
      g.fillStyle = `rgb(${34 + v + dry},${48 + v + (dry >> 1)},${22 + (v >> 1)})`;
      g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 6, 2 + rng() * 6);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
    return t;
  }
  function getContactShadowTex() {
    if (contactShadowTex) return contactShadowTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0.0, 'rgba(6,10,16,0.92)');
    gr.addColorStop(0.42, 'rgba(6,10,16,0.68)');
    gr.addColorStop(0.75, 'rgba(6,10,16,0.22)');
    gr.addColorStop(1.0, 'rgba(6,10,16,0.0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    contactShadowTex = new THREE.CanvasTexture(c);
    contactShadowTex.generateMipmaps = false;
    contactShadowTex.minFilter = THREE.LinearFilter;
    return contactShadowTex;
  }

  /* ---- Sky Palette + Sun Direction from Time-of-Day ---- */
  function computeSkyState(l) {
    const pk = activePack(l);
    const sp = (window.kfW3DEnv ? kfW3DEnv.getSkyPalette(l) : null) || (pk && pk.compiled && pk.compiled.params && pk.compiled.params.sky) || {};
    const tod = clamp(l.w3d_tod ?? 17.2, 0, 24);
    const az = (l.w3d_sunAz ?? -14) * DEG + ((tod - 12) / 12) * 0.9;
    const todEl = Math.sin(((tod - 6) / 24) * Math.PI * 2) * 56;
    const el = clamp(todEl + ((l.w3d_sunEl ?? 22) - 22), -16, 85) * DEG;
    const sunDir = new THREE.Vector3(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      -Math.cos(el) * Math.cos(az)
    ).normalize();

    const day = clamp((sunDir.y + 0.08) / 0.45, 0, 1);
    const night = clamp((-sunDir.y + 0.08) / 0.30, 0, 1);
    const sunset = clamp(1 - Math.abs(sunDir.y - 0.06) / 0.28, 0, 1);
    const zenith = new THREE.Color(sp.zenithNight || '#071024').lerp(new THREE.Color(sp.zenithDay || '#2d6fd6'), day).lerp(new THREE.Color(sp.zenithSunset || '#2a3560'), sunset * 0.45);
    const horizon = new THREE.Color(sp.horizonNight || '#1a2d4c').lerp(new THREE.Color(sp.horizonDay || '#cfdbe0'), day).lerp(new THREE.Color(sp.horizonSunset || '#f49354'), sunset * 0.85);
    const sunCol = new THREE.Color(sp.sunNight || '#8ab6f8').lerp(new THREE.Color(sp.sunDay || '#fff3d6'), day).lerp(new THREE.Color(sp.sunSunset || '#ff8844'), sunset * 0.78);
    const groundCol = new THREE.Color(sp.groundNight || '#162332').lerp(new THREE.Color(sp.groundDay || '#3b4e2b'), day);
    return { sunDir, day, night, sunset, zenith, horizon, sunCol, groundCol };
  }

  /* ---- Custom GLSL Sky Dome ---- */
  const SKY_VERT = `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const SKY_FRAG = `
    uniform float uTime, uCloudAmt, uFogDensity, uWind, uNight;
    uniform vec2 uWindDir;
    uniform vec3 uSunDir, uZenithCol, uHorizonCol, uSunCol, uGroundCol;
    varying vec3 vDir;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.04 + vec2(13.1, 7.7); a *= 0.5; }
      return v;
    }
    void main() {
      vec3 dir = normalize(vDir);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 sky = mix(uHorizonCol, uZenithCol, pow(h, 0.52));
      if (dir.y < 0.0) sky = mix(uHorizonCol, uGroundCol, clamp(-dir.y * 4.5, 0.0, 1.0));
      vec3 sDir = normalize(uSunDir);
      float sDot = dot(dir, sDir);
      float up = smoothstep(-0.14, 0.14, sDir.y);
      float glow = pow(max(sDot, 0.0), 5.0) * 0.48 + pow(max(sDot, 0.0), 36.0) * 0.78;
      float disc = smoothstep(0.9968, 0.9988, sDot) * smoothstep(-0.08, 0.04, sDir.y);
      sky += uSunCol * (glow * up + disc * 2.4);
      if (dir.y > 0.01 && uCloudAmt > 0.005) {
        vec2 drift = uWindDir * uTime * (0.012 + uWind * 0.018);
        vec2 cuv = dir.xz / (dir.y + 0.24) * 1.25 - drift;
        float n = fbm(cuv) * 0.72 + fbm(cuv * 1.85 - drift * 0.45) * 0.28;
        float thr = mix(0.75, 0.30, uCloudAmt);
        float c = smoothstep(thr, thr + 0.24, n) * smoothstep(0.02, 0.20, dir.y);
        vec3 cDay = mix(uHorizonCol * 0.82 + vec3(0.16), uSunCol * 1.15, 0.38 + 0.48 * max(sDot, 0.0));
        vec3 cNight = uHorizonCol * vec3(0.85, 1.0, 1.32) + vec3(0.04, 0.07, 0.14);
        sky = mix(sky, mix(cDay, cNight, uNight * 0.85), c * 0.84);
      }
      vec3 hDir = normalize(vec3(dir.x, 0.0, dir.z) + vec3(1e-5, 0.0, 0.0));
      float hSun = dot(hDir, sDir);
      vec3 hazeCol = uHorizonCol + uSunCol * (pow(max(hSun, 0.0), 5.0) * 0.36 * up);
      hazeCol = mix(hazeCol, hazeCol * vec3(0.82, 0.94, 1.24) + vec3(0.015, 0.036, 0.078), uNight * 0.55);
      vec3 flatLand = mix(uGroundCol * 1.18, hazeCol, 0.66);
      float landBand = smoothstep(0.045, -0.025, dir.y);
      sky = mix(sky, flatLand, landBand * 0.72);
      float hazeBand = exp(-abs(dir.y) * 7.0) * clamp(0.55 + uFogDensity * 8.0, 0.55, 0.96);
      sky = mix(sky, hazeCol, hazeBand * 0.88);
      float night = smoothstep(0.05, -0.18, sDir.y);
      if (night > 0.01 && dir.y > 0.06) {
        float st = step(0.995, hash(floor(dir.xz / (dir.y + 0.35) * 140.0)));
        sky += vec3(0.85, 0.92, 1.0) * st * night * smoothstep(0.06, 0.35, dir.y);
      }
      gl_FragColor = vec4(sky, 1.0);
    }
  `;

  /* ---- Aerial Distance-Fog Shader Patch (Ground + GLB Models) ---- */
  function patchAerialFog(mat, shared) {
    if (!mat || mat.userData._w3dFog) return;
    mat.userData._w3dFog = true;
    mat.fog = false;
    mat.customProgramCacheKey = () => 'w3d-aerial-fog';
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, r) => {
      if (prev) prev(shader, r);
      shader.uniforms.uFogDensity = shared.uFogDensity;
      shader.uniforms.uFogColor = shared.uFogColor;
      shader.uniforms.uSunColor = shared.uSunColor;
      shader.uniforms.uSunDir = shared.uSunDir;
      shader.uniforms.uNight = shared.uNight;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW3dPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW3dPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFogDensity, uNight;\nuniform vec3 uFogColor, uSunColor, uSunDir;\nvarying vec3 vW3dPos;')
        .replace('#include <fog_fragment>', `
          vec3 _wDir = normalize(vW3dPos - cameraPosition);
          vec3 _hDir = normalize(vec3(_wDir.x, 0.0, _wDir.z) + vec3(1e-5, 0.0, 0.0));
          float _sUp = smoothstep(-0.14, 0.14, uSunDir.y);
          vec3 _skyHoriz = uFogColor + uSunColor * (pow(max(dot(_hDir, normalize(uSunDir)), 0.0), 5.0) * 0.42 * _sUp);
          _skyHoriz = mix(_skyHoriz, _skyHoriz * vec3(0.82, 0.94, 1.24) + vec3(0.015, 0.036, 0.078), uNight * 0.55);
          float _dist = length(vW3dPos - cameraPosition);
          float _fd = max(0.0, _dist - 8.0) * uFogDensity;
          float _fFac = clamp(1.0 - exp(-(_fd * _fd)), 0.0, 1.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, _skyHoriz, _fFac);
        `);
    };
    mat.needsUpdate = true;
  }

  /* ---- World-Locked Endless Ground Shader (root -> meadow -> horizon fog) ---- */
  function patchGroundShader(mat, shared) {
    mat.fog = false;
    mat.customProgramCacheKey = () => 'w3d-endless-ground';
    mat.onBeforeCompile = shader => {
      shader.uniforms.uFogDensity = shared.uFogDensity;
      shader.uniforms.uFogColor = shared.uFogColor;
      shader.uniforms.uSunColor = shared.uSunColor;
      shader.uniforms.uSunDir = shared.uSunDir;
      shader.uniforms.uNight = shared.uNight;
      shader.uniforms.uTime = shared.uTime;
      shader.uniforms.uGroundMode = shared.uGroundMode;
      shader.uniforms.uGroundColA = shared.uGroundColA;
      shader.uniforms.uGroundColB = shared.uGroundColB;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW3dPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW3dPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uFogDensity, uNight, uTime, uGroundMode;
          uniform vec3 uFogColor, uSunColor, uSunDir, uGroundColA, uGroundColB;
          varying vec3 vW3dPos;
          float _gndH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float _gndN(vec2 p){
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(_gndH(i), _gndH(i + vec2(1.0, 0.0)), f.x),
                       mix(_gndH(i + vec2(0.0, 1.0)), _gndH(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float _gDist = length(vW3dPos.xz - cameraPosition.xz);
          float _n1 = _gndN(vW3dPos.xz * 0.11) * 0.65 + _gndN(vW3dPos.xz * 0.27 + vec2(5.2, 1.3)) * 0.35;
          float _n2 = _gndN(vW3dPos.xz * 0.075 + vec2(17.3, 9.1));
          float _micro = _gndN(vW3dPos.xz * 1.4) * 0.16;
          if (uGroundMode < 0.5) {
            vec3 _soil = uGroundColA + vec3(_micro * 0.3, _micro * 0.4, _micro * 0.2);
            vec3 _meadow = uGroundColB * mix(vec3(0.72, 0.80, 0.72), vec3(1.16, 1.20, 1.0), smoothstep(0.24, 0.78, _n1));
            _meadow = mix(_meadow, vec3(0.42, 0.39, 0.18), smoothstep(0.56, 0.86, _n2) * 0.48);
            diffuseColor.rgb = mix(_soil, _meadow, smoothstep(10.0, 32.0, _gDist));
          } else if (uGroundMode < 1.5) {
            float _rip = sin(vW3dPos.x * 1.4 + _n1 * 3.2) * 0.5 + 0.5;
            diffuseColor.rgb = mix(uGroundColA, uGroundColB, clamp(_n1 * 0.7 + _rip * 0.22 + _micro * 0.25, 0.0, 1.0));
          } else if (uGroundMode < 2.5) {
            float _sp = step(0.96, _gndH(floor(vW3dPos.xz * 6.0))) * 0.18;
            diffuseColor.rgb = mix(uGroundColA, uGroundColB, clamp(_n1 * 0.85 + 0.15, 0.0, 1.0)) + vec3(_sp);
          } else if (uGroundMode < 3.5) {
            float _sh = vW3dPos.z + sin(vW3dPos.x * 0.12) * 2.2;
            float _wMask = smoothstep(-5.5, -9.5, _sh);
            float _foam = smoothstep(0.9, 0.0, abs(_sh + 7.2 + sin(uTime * 1.5 + vW3dPos.x * 0.4) * 0.6)) * 0.55;
            vec3 _sand = mix(uGroundColA * 0.86, uGroundColA * 1.08, _n1);
            vec3 _sea = mix(uGroundColB * 0.75, uGroundColB * 1.25, _gndN(vW3dPos.xz * 0.45 + vec2(uTime * 0.3, 0.0)));
            diffuseColor.rgb = mix(_sand, _sea, _wMask) + vec3(_foam);
          } else if (uGroundMode < 4.5) {
            float _ax = abs(vW3dPos.x);
            float _road = 1.0 - smoothstep(4.6, 5.1, _ax);
            float _curb = smoothstep(4.6, 4.9, _ax) * (1.0 - smoothstep(5.3, 5.6, _ax));
            float _dash = step(0.42, fract(vW3dPos.z * 0.14)) * (1.0 - smoothstep(0.08, 0.13, _ax));
            vec3 _asph = uGroundColA * (0.85 + _micro * 0.9);
            vec3 _walk = uGroundColB * (0.92 + _n1 * 0.16);
            diffuseColor.rgb = mix(_walk, _asph, _road);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.77, 0.80), _curb * 0.6);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.82, 0.38), _dash * _road);
          } else {
            diffuseColor.rgb = mix(uGroundColB, uGroundColA, smoothstep(4.0, 26.0, _gDist));
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.86, 1.26) + vec3(0.012, 0.030, 0.062), uNight * 0.72);
        `)
        .replace('#include <fog_fragment>', `
          vec3 _wDir = normalize(vW3dPos - cameraPosition);
          vec3 _hDir = normalize(vec3(_wDir.x, 0.0, _wDir.z) + vec3(1e-5, 0.0, 0.0));
          float _sUp = smoothstep(-0.14, 0.14, uSunDir.y);
          vec3 _skyHoriz = uFogColor + uSunColor * (pow(max(dot(_hDir, normalize(uSunDir)), 0.0), 5.0) * 0.36 * _sUp);
          _skyHoriz = mix(_skyHoriz, _skyHoriz * vec3(0.82, 0.94, 1.24) + vec3(0.015, 0.036, 0.078), uNight * 0.55);
          float _dist = length(vW3dPos - cameraPosition);
          float _fd = max(0.0, _dist - 8.0) * uFogDensity;
          float _fogF = clamp(1.0 - exp(-(_fd * _fd)), 0.0, 1.0);
          float _edgeF = smoothstep(130.0, 370.0, _dist);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, _skyHoriz, max(_fogF, _edgeF));
        `);
    };
    mat.needsUpdate = true;
  }

  /* ---- Tapered Curved Blade Geometry + Instanced Grass ---- */
  function makeBladeGeo() {
    const pos = [], nrm = [], idx = [];
    const segs = 3, h = 0.58, w0 = 0.068;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, y = t * h, z = t * t * 0.12;
      const hw = w0 * 0.5 * (1 - t * 0.92);
      if (i === segs) {
        pos.push(0, y, z); nrm.push(0, 0.72, 0.69);
      } else {
        pos.push(-hw, y, z, hw, y, z);
        nrm.push(-0.22, 0.82, 0.52, 0.22, 0.82, 0.52);
      }
    }
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const top = segs * 2;
    idx.push((segs - 1) * 2, (segs - 1) * 2 + 1, top);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setIndex(idx);
    return geo;
  }

  function disposeGrass(st) {
    if (st.grassGroup) { st.scene.remove(st.grassGroup); st.grassGroup = null; }
    if (st.grassChunks) { st.grassChunks.forEach(c => { if (c.dispose) c.dispose(); }); st.grassChunks = null; }
    if (st.grassGeo) { st.grassGeo.dispose(); st.grassGeo = null; }
    if (st.grassMat) { st.grassMat.dispose(); st.grassMat = null; }
  }

  function buildGrass(st, qualKey, packRec) {
    disposeGrass(st);
    const perChunk = (QUAL[qualKey] || QUAL.med).perChunk;
    const geo = makeBladeGeo();
    const keepArr = new Float32Array(perChunk);
    for (let i = 0; i < perChunk; i++) keepArr[i] = i / perChunk;
    geo.setAttribute('aKeep', new THREE.InstancedBufferAttribute(keepArr, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), CHUNK_SIZE * 0.82);

    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    mat.fog = false;
    const _pkSig = (packRec && packRec.compiled && packRec.compiled.sig) || 'fallback';
    const _gColGlsl = (packRec && packRec.compiled && packRec.compiled.shaders && packRec.compiled.shaders.grassColor) || FALLBACK_GRASS_COLOR;
    const _fogGlsl = (packRec && packRec.compiled && packRec.compiled.shaders && packRec.compiled.shaders.fogFrag) || FALLBACK_FOG_FRAG;
    mat.customProgramCacheKey = () => 'w3d-grass-chunk-' + _pkSig;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTime = st.u.uTime;
      shader.uniforms.uWind = st.u.uWind;
      shader.uniforms.uWindDir = st.u.uWindDir;
      shader.uniforms.uNight = st.u.uNight;
      shader.uniforms.uFogDensity = st.u.uFogDensity;
      shader.uniforms.uFogColor = st.u.uFogColor;
      shader.uniforms.uSunColor = st.u.uSunColor;
      shader.uniforms.uSunDir = st.u.uSunDir;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aKeep;\nuniform float uTime, uWind;\nuniform vec2 uWindDir;\nvarying float vGrassH;\nvarying vec3 vW3dPos;')
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vGrassH = clamp(position.y / 0.58, 0.0, 1.0);
          vec3 _wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #ifdef USE_INSTANCING
            _wp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif
          float _cd = length(_wp.xz - cameraPosition.xz);
          float _fEnd = mix(27.5, 14.0, aKeep);
          float _hFade = 1.0 - smoothstep(_fEnd - 6.5, _fEnd, _cd);
          transformed.y *= _hFade;
          transformed.xz *= mix(1.0, 1.38, smoothstep(8.0, 26.0, _cd)) * step(0.01, _hFade);
          float _sw = vGrassH * vGrassH * _hFade;
          float _ph = dot(_wp.xz, uWindDir) * 0.42;
          float _w1 = sin(uTime * (1.8 + uWind * 1.4) - _ph + _wp.z * 0.18);
          float _w2 = cos(uTime * (3.1 + uWind * 2.0) + _wp.x * 0.85 - _wp.z * 0.65) * 0.35;
          float _g = (_w1 + _w2) * uWind * 0.30 * _sw;
          transformed.x += _g * uWindDir.x;
          transformed.z += _g * uWindDir.y;
          transformed.y -= abs(_g) * 0.22 * _sw;
        `)
        .replace('#include <worldpos_vertex>', `
          #include <worldpos_vertex>
          #ifdef USE_INSTANCING
            vW3dPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vW3dPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uFogDensity, uNight;
          uniform vec3 uFogColor, uSunColor, uSunDir;
          varying float vGrassH;
          varying vec3 vW3dPos;
          float _ghash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float _gnoise(vec2 p){
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(_ghash(i), _ghash(i + vec2(1.0, 0.0)), f.x),
                       mix(_ghash(i + vec2(0.0, 1.0)), _ghash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + _gColGlsl)
        .replace('#include <fog_fragment>', `
          vec3 _blDir = normalize(vW3dPos - cameraPosition);
          float _bl = pow(max(dot(_blDir, normalize(uSunDir)), 0.0), 4.0) * vGrassH * 0.28 * smoothstep(-0.14, 0.14, uSunDir.y);
          gl_FragColor.rgb += uSunColor * _bl;
        ` + _fogGlsl);
    };

    const group = new THREE.Group();
    const chunks = [];
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    const side = GRID_RAD * 2 + 1;
    let idx = 0;
    for (let dz = -GRID_RAD; dz <= GRID_RAD; dz++) {
      for (let dx = -GRID_RAD; dx <= GRID_RAD; dx++) {
        const inst = new THREE.InstancedMesh(geo, mat, perChunk);
        inst.receiveShadow = true;
        inst.frustumCulled = true;
        const rng = mulberry(4207 + idx * 131);
        for (let i = 0; i < perChunk; i++) {
          dummy.position.set((rng() - 0.5) * CHUNK_SIZE, 0, (rng() - 0.5) * CHUNK_SIZE);
          dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
          const sx = 0.55 + rng() * 1.1;
          const sy = 0.45 + Math.pow(rng(), 0.85) * 1.35;
          dummy.scale.set(sx, sy, 0.75 + rng() * 0.65);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          col.setHSL(0.225 + (rng() - 0.5) * 0.08, 0.34 + rng() * 0.22, 0.21 + rng() * 0.20);
          inst.setColorAt(i, col);
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.userData.gx = dx; inst.userData.gz = dz;
        inst.position.set(dx * CHUNK_SIZE, 0, dz * CHUNK_SIZE);
        group.add(inst);
        chunks.push(inst);
        idx++;
      }
    }
    st.scene.add(group);
    st.grassGroup = group;
    st.grassChunks = chunks;
    st.grassGeo = geo;
    st.grassMat = mat;
    st.grassChunkCap = perChunk;
    st.qual = qualKey;
  }

  function updateGrassChunks(st, den) {
    if (!st.grassChunks || !st.grassChunks.length) return;
    const camX = st.camera.position.x, camZ = st.camera.position.z;
    const cx = Math.round(camX / CHUNK_SIZE), cz = Math.round(camZ / CHUNK_SIZE);
    const needed = new Set();
    for (let dz = -GRID_RAD; dz <= GRID_RAD; dz++) {
      for (let dx = -GRID_RAD; dx <= GRID_RAD; dx++) needed.add((cx + dx) + ',' + (cz + dz));
    }
    const free = [];
    st.grassChunks.forEach(c => {
      const k = c.userData.gx + ',' + c.userData.gz;
      if (needed.has(k)) needed.delete(k);
      else free.push(c);
    });
    let fi = 0;
    needed.forEach(k => {
      const c = free[fi++];
      if (!c) return;
      const [gx, gz] = k.split(',').map(Number);
      c.userData.gx = gx; c.userData.gz = gz;
      c.position.set(gx * CHUNK_SIZE, 0, gz * CHUNK_SIZE);
    });
    const cap = st.grassChunkCap;
    const activeN = Math.floor(cap * den);
    st.grassChunks.forEach(c => {
      if (activeN <= 0) { c.visible = false; return; }
      const d = Math.hypot(c.position.x - camX, c.position.z - camZ);
      const dMin = Math.max(0, d - CHUNK_SIZE * 0.72);
      const keepFrac = clamp((28.0 - dMin) / 14.0, 0, 1);
      const n = Math.min(activeN, Math.ceil(cap * keepFrac));
      c.count = n;
      c.visible = n > 0;
    });
  }
  /* ---- Runtime Scene Creation & Disposal ---- */
  function calcRtDims(qualKey) {
    const p = app.project || {};
    const asp = (p.ratioW || 16) / (p.ratioH || 9);
    const lim = (QUAL[qualKey] || QUAL.med).maxRt;
    let w = asp >= 1 ? lim : Math.round(lim * asp);
    let h = asp >= 1 ? Math.round(lim / asp) : lim;
    return { w: Math.max(256, w), h: Math.max(256, h) };
  }

  function ensureState(layer) {
    let st = states.get(layer.id);
    const pk = activePack(layer);
    const pkSig = (pk && pk.compiled && pk.compiled.sig) || 'fallback';
    const q = defaultQual(layer);
    const d = calcRtDims(q);
    if (st) {
      if (st.rt.width !== d.w || st.rt.height !== d.h) st.rt.setSize(d.w, d.h);
      if (st.packSig !== pkSig) {
        st.packSig = pkSig;
        const sf = (pk && pk.compiled && pk.compiled.shaders && pk.compiled.shaders.skyFrag) || FALLBACK_SKY_FRAG;
        st.sky.material.fragmentShader = sf;
        st.sky.material.needsUpdate = true;
        buildGrass(st, q, pk);
      } else if (st.qual !== q) {
        buildGrass(st, q, pk);
        const sm = (QUAL[q] || QUAL.med).shadow;
        if (st.sun.shadow.mapSize.x !== sm) {
          st.sun.shadow.mapSize.set(sm, sm);
          if (st.sun.shadow.map) { st.sun.shadow.map.dispose(); st.sun.shadow.map = null; }
        }
      }
      return st;
    }
    const rt = new THREE.WebGLRenderTarget(d.w, d.h, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false
    });
    rt.texture.generateMipmaps = false;

    const wScene = new THREE.Scene();
    if (typeof getStudioEnvMap === 'function') wScene.environment = getStudioEnvMap(renderer);
    const wCam = new THREE.PerspectiveCamera(50, d.w / d.h, 0.1, 900);
    wCam.position.set(0, 2.2, 7.5);
    wCam.lookAt(0, 0.8, 0);

    const u = {
      uTime: { value: 0 },
      uWind: { value: 0.85 },
      uWindDir: { value: new THREE.Vector2(0.876, 0.482) },
      uNight: { value: 0 },
      uCloudAmt: { value: 0.45 },
      uFogDensity: { value: 0.022 },
      uGroundMode: { value: 0 },
      uGroundColA: { value: new THREE.Color('#29381c') },
      uGroundColB: { value: new THREE.Color('#405926') },
      uFogColor: { value: new THREE.Color('#b6d6f2') },
      uSunColor: { value: new THREE.Color('#fff4d8') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.7).normalize() },
      uZenithCol: { value: new THREE.Color('#2d6fd6') },
      uHorizonCol: { value: new THREE.Color('#b6d6f2') },
      uGroundCol: { value: new THREE.Color('#3b4e2b') }
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime, uCloudAmt: u.uCloudAmt, uFogDensity: u.uFogDensity,
        uWind: u.uWind, uWindDir: u.uWindDir, uNight: u.uNight, uSunDir: u.uSunDir,
        uZenithCol: u.uZenithCol, uHorizonCol: u.uHorizonCol,
        uSunCol: u.uSunColor, uGroundCol: u.uGroundCol
      },
      vertexShader: SKY_VERT, fragmentShader: (pk && pk.compiled && pk.compiled.shaders && pk.compiled.shaders.skyFrag) || FALLBACK_SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), skyMat);
    sky.frustumCulled = false;
    wScene.add(sky);

    const sun = new THREE.DirectionalLight(0xfff4d8, 1.4);
    sun.castShadow = true;
    const sm = (QUAL[q] || QUAL.med).shadow;
    sun.shadow.mapSize.set(sm, sm);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 80;
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
    wScene.add(sun); wScene.add(sun.target);

    const hemi = new THREE.HemisphereLight(0xaad0ff, 0x3b4e2b, 0.6);
    const amb = new THREE.AmbientLight(0xffffff, 0.25);
    wScene.add(hemi); wScene.add(amb);

    const gTex = null;
    const gMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
    patchGroundShader(gMat, u);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(420, 64), gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    wScene.add(ground);

    st = { rt, scene: wScene, camera: wCam, sky, sun, hemi, amb, ground, gTex, u, grassGroup: null, grassChunks: null, grassGeo: null, grassMat: null, grassChunkCap: 0, qual: q, models: new Map(), planeMat: null, planeGeo: null };
    st.packSig = pkSig;
    buildGrass(st, q, pk);
    states.set(layer.id, st);
    return st;
  }

  function disposeState(id) {
    const st = states.get(id);
    if (!st) return;
    st.rt.dispose();
    disposeGrass(st);
    if (st.ground) { st.ground.geometry.dispose(); st.ground.material.dispose(); }
    if (st.gTex) st.gTex.dispose();
    if (st.sky) { st.sky.geometry.dispose(); st.sky.material.dispose(); }
    if (st.planeGeo) st.planeGeo.dispose();
    if (st.planeMat) st.planeMat.dispose();
    st.models.forEach(m => { if (m.root) disposeObj(m.root); });
    states.delete(id);
  }
  function disposeObj(obj) {
    obj.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      const ms = Array.isArray(c.material) ? c.material : (c.material ? [c.material] : []);
      ms.forEach(m => { ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'].forEach(k => { if (m[k] && m[k] !== contactShadowTex) m[k].dispose(); }); m.dispose(); });
    });
  }

  /* ---- Composite Plane Builder (called from js/04 buildLayerVisual) ---- */
  function buildSceneLayer(group, layer) {
    const st = ensureState(layer);
    const p = app.project || {};
    const dims = typeof computeResolutionDims === 'function'
      ? computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p')
      : { w: 1920, h: 1080 };
    const pxScale = typeof mvPxScale === 'function' ? mvPxScale() : (dims.h / (2 * 7.5 * Math.tan(25 * DEG)));
    const sw = dims.w / pxScale, sh = dims.h / pxScale;
    if (st.planeGeo) st.planeGeo.dispose();
    if (st.planeMat) st.planeMat.dispose();
    st.planeGeo = new THREE.PlaneGeometry(sw, sh, 20, 12);
    st.planeMat = makeFxShaderMaterial(st.rt.texture, '#000000');
    const mesh = new THREE.Mesh(st.planeGeo, st.planeMat);
    mesh.name = 'w3dComposite';
    mesh.userData.sharedAsset = true;
    group.add(mesh);
  }

  /* ---- GLB Model Loading inside a World3D Scene ---- */
  function loadModelIntoScene(st, layer) {
    const key = (layer.mediaKey || '') + '|' + (layer.mediaSrc || '');
    const cur = st.models.get(layer.id);
    if (cur && cur.key === key) return cur;
    if (cur && cur.holder) { st.scene.remove(cur.holder); disposeObj(cur.holder); }
    const holder = new THREE.Group();
    holder.rotation.order = 'YXZ';
    st.scene.add(holder);
    const entry = { key, holder, root: null, loading: true };
    st.models.set(layer.id, entry);

    const parseBuf = buf => {
      if (typeof THREE.GLTFLoader !== 'function') { showToast('GLTFLoader missing'); return; }
      new THREE.GLTFLoader().parse(buf, '', gltf => {
        if (st.models.get(layer.id) !== entry) return;
        const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        if (!root) return;
        const box = new THREE.Box3().setFromObject(root);
        const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
        box.getSize(sz); box.getCenter(ctr);
        const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
        const norm = 4.2 / maxD;
        root.scale.multiplyScalar(norm);
        root.position.set(-ctr.x * norm, -box.min.y * norm, -ctr.z * norm);
        root.traverse(c => {
          if (!c.isMesh) return;
          c.castShadow = true; c.receiveShadow = true;
          const conv = m => {
            if (!m) return m;
            let out = m;
            if (m.isMeshBasicMaterial) {
              out = new THREE.MeshStandardMaterial({
                color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
                map: m.map || null, transparent: m.transparent, opacity: m.opacity,
                side: m.side, roughness: 0.55, metalness: 0.15
              });
              m.dispose();
            }
            out.userData._w3dCarMat = true;
            if (st.scene.environment && !out.envMap && 'envMap' in out) out.envMap = st.scene.environment;
            patchAerialFog(out, st.u);
            return out;
          };
          c.material = Array.isArray(c.material) ? c.material.map(conv) : conv(c.material);
        });
        const shW = Math.max(0.9, sz.x * norm * 1.28);
        const shD = Math.max(0.9, sz.z * norm * 1.22);
        const shMat = new THREE.MeshBasicMaterial({
          map: getContactShadowTex(), transparent: true, opacity: 0.68,
          depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
        });
        patchAerialFog(shMat, st.u);
        const shMesh = new THREE.Mesh(new THREE.PlaneGeometry(shW, shD), shMat);
        shMesh.rotation.x = -Math.PI / 2;
        shMesh.position.y = 0.018;
        shMesh.renderOrder = 2;
        entry.shadow = shMesh;
        holder.add(shMesh);
        holder.add(root);
        entry.root = root; entry.loading = false;
        if (typeof evaluateAll === 'function') evaluateAll();
      }, () => { entry.loading = false; showToast('Could not parse GLB'); });
    };

    (async () => {
      try {
        let buf = null;
        if (layer.mediaSrc) {
          const r = await fetch(layer.mediaSrc); buf = await r.arrayBuffer();
        } else if (layer.mediaKey && typeof mediaDB !== 'undefined') {
          const b = await mediaDB.get(layer.mediaKey);
          if (b) buf = await b.arrayBuffer();
        }
        if (buf) parseBuf(buf);
      } catch (e) { entry.loading = false; }
    })();
    return entry;
  }

  /* ---- Sync + Render All Active 3D Scene Layers to RenderTargets ---- */
  function syncAndRender() {
    if (!app.project || !renderer) return;
    const layers = app.project.layers || [];
    const liveIds = new Set(layers.filter(l => l.type === 'world3d').map(l => l.id));
    for (const id of Array.from(states.keys())) if (!liveIds.has(id)) disposeState(id);

    const activeScenes = layers.filter(l => {
      if (l.type !== 'world3d' || l.visible === false) return false;
      return app.time >= (l.start || 0) - 0.001 && app.time <= (l.end ?? app.project.duration) + 0.011;
    });
    if (!activeScenes.length) { syncGizmo(); return; }

    const prevRT = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    const prevAlpha = renderer.getClearAlpha();
    const prevCol = new THREE.Color(); renderer.getClearColor(prevCol);

    activeScenes.forEach(sc => {
      const st = ensureState(sc);
      const sky = computeSkyState(sc);
      st.u.uTime.value = app.time;
      st.u.uWind.value = clamp(sc.w3d_wind ?? 0.85, 0, 3);
      st.u.uCloudAmt.value = clamp(sc.w3d_cloud ?? 0.45, 0, 1);
      st.u.uFogDensity.value = clamp(sc.w3d_fog ?? 0.022, 0, 0.15);
      st.u.uNight.value = sky.night;
      st.u.uFogColor.value.copy(sky.horizon);
      st.u.uSunColor.value.copy(sky.sunCol);
      st.u.uSunDir.value.copy(sky.sunDir);
      st.u.uZenithCol.value.copy(sky.zenith);
      st.u.uHorizonCol.value.copy(sky.horizon);
      st.u.uGroundCol.value.copy(sky.groundCol);

      const baseSun = clamp(sc.w3d_sunInt ?? 1.4, 0, 4);
      const ambInt = clamp(sc.w3d_ambInt ?? 0.75, 0, 3);
      st.sun.color.copy(sky.sunCol).lerp(new THREE.Color('#7aa8f5'), sky.night * 0.85);
      st.sun.intensity = baseSun * (0.28 + 0.72 * sky.day);
      const lDir = sky.sunDir.clone();
      if (lDir.y < 0.24) { lDir.y = 0.24; lDir.normalize(); }
      st.sun.position.copy(lDir).multiplyScalar(32);
      st.sun.target.position.set(0, 0, 0);
      st.sun.target.updateMatrixWorld();
      st.hemi.color.copy(sky.horizon).lerp(new THREE.Color('#5f8ee0'), sky.night * 0.78);
      st.hemi.groundColor.copy(sky.groundCol).lerp(new THREE.Color('#1b2c3f'), sky.night * 0.65);
      st.hemi.intensity = ambInt * (0.62 + 0.38 * sky.day);
      st.amb.color.copy(sky.zenith).lerp(new THREE.Color('#4b76c8'), sky.night * 0.88);
      st.amb.intensity = ambInt * (0.28 + 0.36 * sky.night);

      const grassDen = clamp(sc.w3d_grassDen ?? 0.7, 0, 1);

      // Sync linked GLB model layers
      const mLayers = layers.filter(l => l.type === 'world3dModel' && l.w3dSceneId === sc.id);
      const mIds = new Set(mLayers.map(l => l.id));
      for (const [mid, ent] of Array.from(st.models.entries())) {
        if (!mIds.has(mid)) { st.scene.remove(ent.holder); if (ent.root) disposeObj(ent.root); st.models.delete(mid); }
      }
      mLayers.forEach(ml => {
        const ent = loadModelIntoScene(st, ml);
        const inR = ml.visible !== false && app.time >= (ml.start || 0) - 0.001 && app.time <= (ml.end ?? app.project.duration) + 0.011;
        ent.holder.visible = inR;
        if (!inR) return;
        ent.holder.position.set(ml.px ?? 0, ml.py ?? 0, ml.pz ?? 0);
        ent.holder.rotation.set((ml.rx ?? 0) * DEG, (ml.ry ?? 0) * DEG, (ml.rz ?? 0) * DEG);
        const s = Math.max(0.02, ml.scale ?? 1);
        ent.holder.scale.set(s, s, s);
        if (ent.shadow) ent.shadow.material.opacity = 0.42 + 0.30 * sky.day;
        if (ent.root) ent.root.traverse(c => {
          if (!c.isMesh) return;
          const ms = Array.isArray(c.material) ? c.material : [c.material];
          ms.forEach(m => { if (m && m.userData._w3dCarMat && 'envMapIntensity' in m) m.envMapIntensity = 0.24 + 0.56 * sky.day; });
        });
      });

      // Sync linked 3D camera layer
      const cams = layers.filter(l => l.type === 'world3dCam' && l.w3dSceneId === sc.id && l.visible !== false &&
        app.time >= (l.start || 0) - 0.001 && app.time <= (l.end ?? app.project.duration) + 0.011);
      const cam = cams.find(c => c.id === app.selectedId) || cams[0];
      const tgtX = cam ? (cam.w3d_tgtX ?? 0) : 0;
      const tgtY = Math.max(0.2, cam ? (cam.w3d_tgtY ?? 0.8) : 0.8);
      const tgtZ = cam ? (cam.w3d_tgtZ ?? 0) : 0;
      if (cam) {
        st.camera.position.set(cam.px ?? 0, Math.max(0.25, cam.py ?? 2.2), cam.pz ?? 7.5);
        st.camera.lookAt(tgtX, tgtY, tgtZ);
        st.camera.fov = clamp(cam.fov ?? 50, 15, 120);
      } else {
        st.camera.position.set(0, 2.2, 7.5);
        st.camera.lookAt(0, 0.8, 0);
        st.camera.fov = 50;
      }
      st.camera.aspect = st.rt.width / st.rt.height;
      st.camera.updateProjectionMatrix();
      st.sky.position.copy(st.camera.position);
      st.ground.position.set(st.camera.position.x, 0, st.camera.position.z);
      st.sun.position.set(tgtX + lDir.x * 32, lDir.y * 32, tgtZ + lDir.z * 32);
      st.sun.target.position.set(tgtX, 0, tgtZ);
      st.sun.target.updateMatrixWorld();
      const _envRes = window.kfW3DEnv ? kfW3DEnv.syncSceneEnv(st, sc) : { useGrass: true };
      updateGrassChunks(st, _envRes.useGrass ? grassDen : 0);

      // Ensure composite plane material still points to live RT texture
      const grp = objectMap.get(sc.id);
      if (grp) {
        const plane = grp.getObjectByName('w3dComposite');
        if (plane && plane.material && plane.material.uniforms && plane.material.uniforms.uMap) {
          plane.material.uniforms.uMap.value = st.rt.texture;
          plane.material.uniforms.uHasMap.value = 1;
        }
      }

      renderer.setRenderTarget(st.rt);
      renderer.autoClear = true;
      renderer.setClearColor(sky.horizon, 1);
      renderer.clear(true, true, true);
      renderer.render(st.scene, st.camera);
    });

    renderer.setRenderTarget(prevRT);
    renderer.setClearColor(prevCol, prevAlpha);
    renderer.autoClear = prevAutoClear;
    syncGizmo();
  }

  /* ---- Layer Creation Helpers ---- */
  function createScene() {
    if (!app.project) return;
    const dur = app.project.duration || 5;
    const n = app.project.layers.filter(l => l.type === 'world3d').length + 1;
    const scId = 'w3d-' + app.project.nextLayerId++;
    const scLayer = defaultLayerProps({
      id: scId, type: 'world3d', name: `3D Scene ${n}`, is3D: false,
      start: 0, end: dur,
      w3d_tod: 17.2, w3d_sunAz: -14, w3d_sunEl: 22, w3d_cloud: 0.45,
      w3d_sunInt: 1.4, w3d_ambInt: 0.75, w3d_fog: 0.022,
      w3d_grassDen: 0.7, w3d_wind: 0.85, w3d_quality: defaultQual(null), w3d_packId: 'aerial-field'
    });
    const camId = 'w3dc-' + app.project.nextLayerId++;
    const camLayer = defaultLayerProps({
      id: camId, type: 'world3dCam', name: `3D Cam ${n}`, is3D: true,
      w3dSceneId: scId, start: 0, end: dur,
      px: 0, py: 2.2, pz: 7.5,
      w3d_tgtX: 0, w3d_tgtY: 0.8, w3d_tgtZ: 0, fov: 50
    });
    pushHistory();
    app.project.layers.push(scLayer, camLayer);
    buildLayerVisual(scLayer);
    app.selectedId = scId;
    app.activeTool = 'w3d';
    syncHierarchyAndTransforms();
    saveProjects();
    renderEditor();
    showToast('3D Scene + 3D Camera created');
  }

  function addCameraFor(sceneId) {
    if (!app.project) return;
    const dur = app.project.duration || 5;
    const n = app.project.layers.filter(l => l.type === 'world3dCam').length + 1;
    addLayerToProject(defaultLayerProps({
      id: 'w3dc-' + app.project.nextLayerId++, type: 'world3dCam', name: `3D Cam ${n}`,
      is3D: true, w3dSceneId: sceneId, start: 0, end: dur,
      px: 0, py: 2.2, pz: 7.5, w3d_tgtX: 0, w3d_tgtY: 0.8, w3d_tgtZ: 0, fov: 50
    }), 'w3d');
    showToast('3D Camera layer added');
  }

  function pickGlb(sceneId, replaceLayer) {
    if (!glbInput) {
      glbInput = document.createElement('input');
      glbInput.type = 'file';
      glbInput.accept = '.glb,.gltf,model/gltf-binary,model/gltf+json';
      glbInput.style.display = 'none';
      document.body.appendChild(glbInput);
    }
    glbInput.value = '';
    glbInput.onchange = () => {
      const f = glbInput.files && glbInput.files[0];
      if (!f || !app.project) return;
      const key = typeof saveMediaBlob === 'function' ? saveMediaBlob(f) : '';
      const url = URL.createObjectURL(f);
      const base = f.name.replace(/\.(glb|gltf)$/i, '').slice(0, 22) || 'Car GLB';
      if (replaceLayer) {
        pushHistory();
        replaceLayer.mediaKey = key; replaceLayer.mediaSrc = url; replaceLayer.modelName = f.name;
        syncHierarchyAndTransforms(); saveProjects(); renderEditor();
        showToast('GLB updated: ' + base);
      } else {
        const dur = app.project.duration || 5;
        addLayerToProject(defaultLayerProps({
          id: 'w3dm-' + app.project.nextLayerId++, type: 'world3dModel', name: base,
          is3D: true, w3dSceneId: sceneId, mediaKey: key, mediaSrc: url, modelName: f.name,
          px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, scale: 1, start: 0, end: dur
        }), 'w3d');
        showToast('GLB added: ' + base);
      }
    };
    glbInput.click();
  }

  /* ---- Camera Orbit / Dolly / Pan Math + Viewport Gizmo ---- */
  function activeCamForSelection() {
    const sel = getSelectedLayer();
    if (!sel || !app.project) return null;
    if (sel.type === 'world3dCam') return sel;
    if (sel.type === 'world3d' && app.activeTool === 'w3d') {
      return app.project.layers.find(l => l.type === 'world3dCam' && l.w3dSceneId === sel.id) || null;
    }
    return null;
  }

  function applyCamOrbit(cam, dx, dy) {
    const tx = cam.w3d_tgtX ?? 0, ty = Math.max(0.2, cam.w3d_tgtY ?? 0.8), tz = cam.w3d_tgtZ ?? 0;
    const off = new THREE.Vector3((cam.px ?? 0) - tx, (cam.py ?? 2.2) - ty, (cam.pz ?? 7.5) - tz);
    const sph = new THREE.Spherical().setFromVector3(off);
    sph.radius = Math.max(0.6, sph.radius);
    sph.theta -= dx * 0.009;
    sph.phi = clamp(sph.phi - dy * 0.009, 0.08, Math.PI * 0.49);
    off.setFromSpherical(sph);
    cam.px = Number((tx + off.x).toFixed(3));
    cam.py = Number(Math.max(0.25, ty + off.y).toFixed(3));
    cam.pz = Number((tz + off.z).toFixed(3));
  }

  function applyCamDolly(cam, delta) {
    const tx = cam.w3d_tgtX ?? 0, ty = Math.max(0.2, cam.w3d_tgtY ?? 0.8), tz = cam.w3d_tgtZ ?? 0;
    const off = new THREE.Vector3((cam.px ?? 0) - tx, (cam.py ?? 2.2) - ty, (cam.pz ?? 7.5) - tz);
    const r = clamp(off.length() * Math.exp(delta * 0.008), 0.6, 80);
    if (off.lengthSq() < 1e-6) off.set(0, 0, 1);
    off.normalize().multiplyScalar(r);
    cam.px = Number((tx + off.x).toFixed(3));
    cam.py = Number(Math.max(0.25, ty + off.y).toFixed(3));
    cam.pz = Number((tz + off.z).toFixed(3));
  }

  function applyCamPan(cam, dx, dy) {
    const pos = new THREE.Vector3(cam.px ?? 0, Math.max(0.25, cam.py ?? 2.2), cam.pz ?? 7.5);
    const tgt = new THREE.Vector3(cam.w3d_tgtX ?? 0, Math.max(0.2, cam.w3d_tgtY ?? 0.8), cam.w3d_tgtZ ?? 0);
    const dist = Math.max(1, pos.distanceTo(tgt));
    const fwd = tgt.clone().sub(pos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const s = dist * 0.0022;
    const shift = right.multiplyScalar(-dx * s).add(up.multiplyScalar(dy * s));
    cam.px = Number((pos.x + shift.x).toFixed(3)); cam.py = Number(Math.max(0.25, pos.y + shift.y).toFixed(3)); cam.pz = Number((pos.z + shift.z).toFixed(3));
    cam.w3d_tgtX = Number((tgt.x + shift.x).toFixed(3)); cam.w3d_tgtY = Number(Math.max(0.2, tgt.y + shift.y).toFixed(3)); cam.w3d_tgtZ = Number((tgt.z + shift.z).toFixed(3));
  }

  function commitCamKf(cam, props) {
    if (typeof findKfIndex === 'function' && findKfIndex(cam, app.time) >= 0) upsertKeyframe(cam, app.time, props);
    syncHierarchyAndTransforms();
    refresh();
  }

  function ensureGizmo() {
    if (gizmoEl || !canvasShell) return;
    gizmoEl = document.createElement('div');
    gizmoEl.className = 'w3d-gizmo';
    gizmoEl.innerHTML = `
      <div class="w3d-ct w3d-gct" data-claytabs="w3d-gizmo"></div>
      <button class="k-btn w3d-gres" title="Reset Camera" aria-label="Reset Camera">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
    `;
    gizmoEl.addEventListener('pointerdown', e => e.stopPropagation());
    if (typeof ClayTabs === 'function') {
      gizmoCt = ClayTabs(gizmoEl.querySelector('.w3d-gct'), [
        { id: 'orbit', label: 'Orbit' },
        { id: 'dolly', label: 'Dolly' },
        { id: 'pan', label: 'Pan' }
      ], id => {
        ui.gizmo = id;
        if (camGizmoCt) camGizmoCt.select(id);
      });
      gizmoCt.select(ui.gizmo);
    }
    gizmoEl.querySelector('.w3d-gres').onclick = e => {
      e.stopPropagation();
      const cam = activeCamForSelection();
      if (!cam) return;
      pushHistory();
      cam.px = 0; cam.py = 2.2; cam.pz = 7.5;
      cam.w3d_tgtX = 0; cam.w3d_tgtY = 0.8; cam.w3d_tgtZ = 0; cam.fov = 50;
      commitCamKf(cam, ['px','py','pz','w3d_tgtX','w3d_tgtY','w3d_tgtZ','fov']);
      saveProjects();
      showToast('3D Camera reset');
    };
    canvasShell.appendChild(gizmoEl);

    canvasShell.addEventListener('wheel', e => {
      const cam = activeCamForSelection();
      if (!cam || app.free3DMode) return;
      e.preventDefault();
      applyCamDolly(cam, e.deltaY * 0.25);
      commitCamKf(cam, ['px','py','pz']);
      saveProjects();
    }, { passive: false });

    canvasShell.addEventListener('touchmove', e => {
      if (e.touches.length !== 2) { pinchDist = 0; return; }
      const cam = activeCamForSelection();
      if (!cam || app.free3DMode) return;
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (pinchDist > 0) {
        applyCamDolly(cam, (pinchDist - d) * 0.8);
        commitCamKf(cam, ['px','py','pz']);
      }
      pinchDist = d;
    }, { passive: true });
    canvasShell.addEventListener('touchend', () => { pinchDist = 0; }, { passive: true });
  }

  function syncGizmo() {
    const cam = activeCamForSelection();
    if (!cam && !gizmoEl) return;
    ensureGizmo();
    if (!gizmoEl) return;
    const open = Boolean(cam && !app.free3DMode);
    gizmoEl.classList.toggle('open', open);
    if (open && gizmoCt) requestAnimationFrame(() => gizmoCt.select(ui.gizmo));
  }

  function handleViewportDown(e) {
    const sel = getSelectedLayer();
    if (!sel || app.free3DMode) return false;
    const cam = sel.type === 'world3dCam' ? sel : (sel.type === 'world3d' && app.activeTool === 'w3d' ? activeCamForSelection() : null);
    if (!cam) return false;
    if (e.target && e.target.closest && e.target.closest('.w3d-gizmo')) return true;
    pushHistory();
    activeGizmoDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, cam };
    try { canvasShell.setPointerCapture(e.pointerId); } catch (_) {}
    const onMove = ev => {
      if (!activeGizmoDrag || ev.pointerId !== activeGizmoDrag.id) return;
      const dx = ev.clientX - activeGizmoDrag.x, dy = ev.clientY - activeGizmoDrag.y;
      activeGizmoDrag.x = ev.clientX; activeGizmoDrag.y = ev.clientY;
      if (ui.gizmo === 'orbit') { applyCamOrbit(cam, dx, dy); commitCamKf(cam, ['px','py','pz']); }
      else if (ui.gizmo === 'dolly') { applyCamDolly(cam, dy * 1.4); commitCamKf(cam, ['px','py','pz']); }
      else { applyCamPan(cam, dx, dy); commitCamKf(cam, ['px','py','pz','w3d_tgtX','w3d_tgtY','w3d_tgtZ']); }
    };
    const onUp = ev => {
      if (!activeGizmoDrag || ev.pointerId !== activeGizmoDrag.id) return;
      activeGizmoDrag = null;
      canvasShell.removeEventListener('pointermove', onMove);
      canvasShell.removeEventListener('pointerup', onUp);
      canvasShell.removeEventListener('pointercancel', onUp);
      saveProjects();
    };
    canvasShell.addEventListener('pointermove', onMove);
    canvasShell.addEventListener('pointerup', onUp);
    canvasShell.addEventListener('pointercancel', onUp);
    return true;
  }

  /* ---- Clay UI Panel (Move-panel structure + kit ruler dials) ---- */
  function closePanel() {
    const el = panel();
    if (el) el.classList.remove('open');
    ui.inputs = [];
  }

  function addDial(host, layer, prop, label, min, max, step, defVal) {
    const wrap = document.createElement('div');
    wrap.className = 'w3d-drow';
    const box = document.createElement('div');
    box.className = 'w3d-dfield';
    const lbl = document.createElement('label');
    lbl.className = 'k-label';
    lbl.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
    inp.value = layer[prop] ?? defVal;
    inp.dataset.w3dProp = prop;
    let pushed = false;
    inp.addEventListener('pointerdown', () => { if (!pushed) { pushHistory(); pushed = true; } });
    inp.addEventListener('input', () => {
      if (!pushed) { pushHistory(); pushed = true; }
      layer[prop] = Number(inp.value);
      if (typeof findKfIndex === 'function' && findKfIndex(layer, app.time, [prop]) >= 0) {
        upsertKeyframe(layer, app.time, [prop]);
      }
      syncHierarchyAndTransforms();
      syncKfButtons(layer);
    });
    inp.addEventListener('change', () => { pushed = false; saveProjects(); });

    const kfBtn = document.createElement('button');
    kfBtn.className = 'fxs-kf';
    kfBtn.title = 'Keyframe ' + label;
    kfBtn.dataset.w3dKf = prop;
    kfBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24"><polygon points="12 4 20 12 12 20 4 12"/></svg>';
    kfBtn.onclick = () => {
      toggleKeyframeAtPlayhead([prop], label);
      syncKfButtons(layer);
    };

    box.appendChild(lbl); box.appendChild(inp);
    wrap.appendChild(box); wrap.appendChild(kfBtn);
    host.appendChild(wrap);
    ui.inputs.push({ inp, prop, defVal });
  }

  function syncKfButtons(layer) {
    const el = panel(); if (!el || !layer) return;
    const railKf = el.querySelector('#w3dKfBtn');
    if (railKf && typeof kfSyncBtn === 'function') kfSyncBtn(railKf);
    el.querySelectorAll('[data-w3d-kf]').forEach(b => {
      const on = typeof findKfIndex === 'function' && findKfIndex(layer, app.time, [b.dataset.w3dKf]) >= 0;
      b.classList.toggle('active', Boolean(on));
    });
  }

  function refresh() {
    const el = panel();
    if (!el || !el.classList.contains('open')) return;
    const sel = getSelectedLayer();
    if (!sel || !['world3d','world3dModel','world3dCam'].includes(sel.type)) { closePanel(); return; }
    ui.inputs.forEach(it => {
      const v = sel[it.prop] ?? it.defVal;
      if (Number(it.inp.value) !== Number(v)) {
        it.inp.value = v;
        it.inp.dispatchEvent(new Event('kd-sync'));
      }
    });
    syncKfButtons(sel);
  }

  function openPanel() {
    const el = panel(), sel = getSelectedLayer();
    if (!el || !sel || !['world3d','world3dModel','world3dCam'].includes(sel.type)) { closePanel(); return; }
    el.classList.add('open');
    ui.inputs = [];

    const tabs = sel.type === 'world3d'
      ? [['sky','Sky'], ['light','Light'], ['grass','Grass'], ['scene','Scene']]
      : (sel.type === 'world3dCam'
        ? [['cam','Camera'], ['tgt','Target']]
        : [['model','GLB Model']]);
    const activeTab = sel.type === 'world3d' ? ui.tab : (sel.type === 'world3dCam' ? ui.camTab : 'model');

    el.innerHTML = `
      <div class="mv-rail">
        <div class="mv-rail-top">
          <button class="mv-rail-btn" id="w3dCloseBtn" title="Close">
            <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
          </button>
          <div class="mv-rail-sep"></div>
          <button class="mv-rail-btn" id="w3dKfBtn" title="Toggle Keyframe">
            <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
          </button>
          <button class="mv-rail-btn" id="w3dEaseBtn" title="Easing Curve">
            <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
          </button>
        </div>
        <button class="mv-rail-btn" id="w3dMoreBtn" title="More Options">
          <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
        </button>
      </div>
      <div class="mv-main">
        <div class="mv-tabs">
          ${tabs.map(([id, lbl]) => `<button class="mv-tab ${activeTab === id ? 'active' : ''}" data-w3d-tab="${id}">${lbl}</button>`).join('')}
        </div>
        <div class="mv-body w3d-body" id="w3dBody"></div>
      </div>
    `;

    el.querySelector('#w3dCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
    el.querySelector('#w3dKfBtn').onclick = () => { toggleKeyframeAtPlayhead(); syncKfButtons(sel); };
    el.querySelector('#w3dEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
    const more = el.querySelector('#w3dMoreBtn');
    more.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, more); };
    el.querySelectorAll('[data-w3d-tab]').forEach(b => b.onclick = () => {
      if (sel.type === 'world3d') ui.tab = b.dataset.w3dTab;
      else if (sel.type === 'world3dCam') ui.camTab = b.dataset.w3dTab;
      openPanel();
    });

    const body = el.querySelector('#w3dBody');
    if (sel.type === 'world3d') {
      if (ui.tab === 'sky') {
        addDial(body, sel, 'w3d_tod', 'Time of Day (h)', 0, 24, 0.1, 17.2);
        addDial(body, sel, 'w3d_sunAz', 'Sun Angle (°)', -180, 180, 1, -14);
        addDial(body, sel, 'w3d_sunEl', 'Sun Elevation (°)', -10, 85, 1, 22);
        addDial(body, sel, 'w3d_cloud', 'Clouds', 0, 1, 0.01, 0.45);
        addDial(body, sel, 'w3d_fog', 'Fog Density', 0, 0.12, 0.001, 0.022);
      } else if (ui.tab === 'light') {
        addDial(body, sel, 'w3d_sunInt', 'Sun Light', 0, 3, 0.05, 1.4);
        addDial(body, sel, 'w3d_ambInt', 'Ambient / Hemi', 0, 2, 0.05, 0.75);
      } else if (ui.tab === 'grass') {
        const qBox = document.createElement('div');
        qBox.className = 'w3d-sec';
        qBox.innerHTML = '<div class="k-label">Phone Quality</div><div class="w3d-ct" data-claytabs="w3d-qual"></div>';
        body.appendChild(qBox);
        if (typeof ClayTabs === 'function') {
          const qCt = ClayTabs(qBox.querySelector('.w3d-ct'), [
            { id: 'low', label: 'Low' },
            { id: 'med', label: 'Med' },
            { id: 'high', label: 'High' }
          ], id => {
            if (sel.w3d_quality === id) return;
            pushHistory();
            sel.w3d_quality = id;
            syncHierarchyAndTransforms(); saveProjects();
          });
          qCt.select(defaultQual(sel));
        }
        addDial(body, sel, 'w3d_grassDen', 'Grass Density', 0, 1, 0.01, 0.7);
        addDial(body, sel, 'w3d_wind', 'Wind Sway', 0, 2.5, 0.05, 0.85);
      } else {
        if (window.kfW3DEnv) kfW3DEnv.renderEnvPicker(body, sel);
        const act = document.createElement('div');
        act.className = 'w3d-actions';
        act.innerHTML = `
          <button class="k-btn primary" id="w3dAddGlb">
            <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12v9M20 7.5L12 12 4 7.5"/></svg>
            <span>Load GLB Car</span>
          </button>
          <button class="k-btn" id="w3dAddCam">
            <svg width="18" height="18" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            <span>Add 3D Camera</span>
          </button>
        `;
        act.querySelector('#w3dAddGlb').onclick = () => pickGlb(sel.id, null);
        act.querySelector('#w3dAddCam').onclick = () => addCameraFor(sel.id);
        body.appendChild(act);

        const kids = (app.project.layers || []).filter(l => l.w3dSceneId === sel.id);
        const list = document.createElement('div');
        list.className = 'w3d-list';
        if (!kids.length) {
          list.innerHTML = '<div class="fxs-sub">No linked 3D models or cameras yet.</div>';
        } else {
          kids.forEach(k => {
            const row = document.createElement('button');
            row.className = 'k-btn w3d-item';
            const tag = k.type === 'world3dCam' ? 'Camera' : 'GLB';
            row.innerHTML = `<span class="w3d-tag">${tag}</span><span class="w3d-iname">${escapeHtml(k.name)}</span>`;
            row.onclick = () => { app.selectedId = k.id; app.activeTool = 'w3d'; renderEditor(); };
            list.appendChild(row);
          });
        }
        body.appendChild(list);
      }
    } else if (sel.type === 'world3dModel') {
      const top = document.createElement('div');
      top.className = 'w3d-actions';
      top.innerHTML = `
        <button class="k-btn primary" id="w3dRepGlb">Replace GLB</button>
        <button class="k-btn" id="w3dBackSc">Back to Scene</button>
      `;
      top.querySelector('#w3dRepGlb').onclick = () => pickGlb(sel.w3dSceneId, sel);
      top.querySelector('#w3dBackSc').onclick = () => {
        if (sel.w3dSceneId) { app.selectedId = sel.w3dSceneId; app.activeTool = 'w3d'; renderEditor(); }
      };
      body.appendChild(top);
      addDial(body, sel, 'px', 'Position X', -25, 25, 0.05, 0);
      addDial(body, sel, 'py', 'Position Y', -5, 15, 0.05, 0);
      addDial(body, sel, 'pz', 'Position Z', -25, 25, 0.05, 0);
      addDial(body, sel, 'rx', 'Rotate X (°)', -180, 180, 1, 0);
      addDial(body, sel, 'ry', 'Rotate Y (°)', -180, 180, 1, 0);
      addDial(body, sel, 'rz', 'Rotate Z (°)', -180, 180, 1, 0);
      addDial(body, sel, 'scale', 'Scale', 0.1, 5, 0.02, 1);
    } else if (sel.type === 'world3dCam') {
      if (ui.camTab === 'cam') {
        const gSec = document.createElement('div');
        gSec.className = 'w3d-sec';
        gSec.innerHTML = '<div class="k-label">Viewport Gizmo</div><div class="w3d-ct" data-claytabs="w3d-cam-gm"></div>';
        body.appendChild(gSec);
        if (typeof ClayTabs === 'function') {
          camGizmoCt = ClayTabs(gSec.querySelector('.w3d-ct'), [
            { id: 'orbit', label: 'Orbit' },
            { id: 'dolly', label: 'Dolly' },
            { id: 'pan', label: 'Pan' }
          ], id => {
            ui.gizmo = id;
            syncGizmo();
          });
          camGizmoCt.select(ui.gizmo);
        }
        addDial(body, sel, 'px', 'Cam Pos X', -40, 40, 0.05, 0);
        addDial(body, sel, 'py', 'Cam Pos Y', 0.2, 30, 0.05, 2.2);
        addDial(body, sel, 'pz', 'Cam Pos Z', -40, 40, 0.05, 7.5);
        addDial(body, sel, 'fov', 'FOV (°)', 15, 120, 1, 50);
      } else {
        const car = (app.project.layers || []).find(l => l.type === 'world3dModel' && l.w3dSceneId === sel.w3dSceneId);
        const aim = document.createElement('div');
        aim.className = 'w3d-actions';
        aim.innerHTML = `<button class="k-btn primary" id="w3dAimCar"${car ? '' : ' disabled'}>Aim at Car</button><button class="k-btn" id="w3dBackSc">Back to Scene</button>`;
        if (car) {
          aim.querySelector('#w3dAimCar').onclick = () => {
            pushHistory();
            sel.w3d_tgtX = car.px ?? 0; sel.w3d_tgtY = Math.max(0.2, (car.py ?? 0) + 0.8); sel.w3d_tgtZ = car.pz ?? 0;
            commitCamKf(sel, ['w3d_tgtX','w3d_tgtY','w3d_tgtZ']); saveProjects();
          };
        }
        aim.querySelector('#w3dBackSc').onclick = () => {
          if (sel.w3dSceneId) { app.selectedId = sel.w3dSceneId; app.activeTool = 'w3d'; renderEditor(); }
        };
        body.appendChild(aim);
        if (!car) {
          const hint = document.createElement('div');
          hint.className = 'fxs-sub';
          hint.textContent = 'Load a car first';
          body.appendChild(hint);
        }
        addDial(body, sel, 'w3d_tgtX', 'Target X', -30, 30, 0.05, 0);
        addDial(body, sel, 'w3d_tgtY', 'Target Y', 0.2, 15, 0.05, 0.8);
        addDial(body, sel, 'w3d_tgtZ', 'Target Z', -30, 30, 0.05, 0);
      }
    }
    syncKfButtons(sel);
    syncGizmo();
  }

  function registerPack(packId, rec) {
    scenePacks.set(packId, rec);
    if (typeof evaluateAll === 'function') evaluateAll();
  }
  function unregisterPack(packId) {
    scenePacks.delete(packId);
    if (typeof evaluateAll === 'function') evaluateAll();
  }
  function onPackQuality(packId, q) {
    if (app && app.project && app.project.layers) {
      app.project.layers.forEach(l => {
        if (l.type === 'world3d' && (l.w3d_packId || 'aerial-field') === packId) l.w3d_quality = q;
      });
    }
    if (typeof evaluateAll === 'function') evaluateAll();
  }

  window.kfW3D = {
    createScene, addCameraFor, pickGlb,
    buildSceneLayer, syncAndRender,
    openPanel, closePanel, refresh,
    handleViewportDown, syncGizmo,
    registerPack, unregisterPack, onPackQuality,
    patchAerialFog, getRenderer: () => renderer
  };
})();
