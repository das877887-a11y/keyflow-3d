/* ===== 78. 3D SCENE ENVIRONMENTS (7 DATA PRESETS + VALIDATED GLB/ZIP IMPORT PACKS) ===== */
(function () {
  const MAX_BYTES = 25 * 1024 * 1024;
  const MAX_TRIS = 150000;
  const MAX_TEX = 2048;

  /* ---- 7 Built-in Data-Only Environment Presets ---- */
  const PRESETS = [
    {
      id: 'aerial-field', name: 'Aerial Field',
      sky: { zenithDay: '#2d6fd6', zenithNight: '#071024', zenithSunset: '#2a3560', horizonDay: '#cfdbe0', horizonNight: '#1a2d4c', horizonSunset: '#f49354', sunDay: '#fff3d6', sunNight: '#8ab6f8', sunSunset: '#ff8844', groundDay: '#3b4e2b', groundNight: '#162332' },
      defaults: { w3d_tod: 17.2, w3d_sunAz: -14, w3d_sunEl: 22, w3d_cloud: 0.45, w3d_sunInt: 1.4, w3d_ambInt: 0.75, w3d_fog: 0.022, w3d_grassDen: 0.7, w3d_wind: 0.85 },
      ground: { mode: 0, colA: '#29381c', colB: '#405926' },
      grass: true, props: 'none'
    },
    {
      id: 'desert', name: 'Desert',
      sky: { zenithDay: '#246bc9', zenithNight: '#090e1f', zenithSunset: '#4a2b4a', horizonDay: '#ebd5b0', horizonNight: '#1f2538', horizonSunset: '#f28444', sunDay: '#fff2cc', sunNight: '#9db8e8', sunSunset: '#ff7b33', groundDay: '#c2985d', groundNight: '#2c241b' },
      defaults: { w3d_tod: 15.8, w3d_sunAz: 24, w3d_sunEl: 34, w3d_cloud: 0.14, w3d_sunInt: 1.75, w3d_ambInt: 0.8, w3d_fog: 0.018, w3d_grassDen: 0, w3d_wind: 0.5 },
      ground: { mode: 1, colA: '#b98b52', colB: '#dfc18e' },
      grass: false, props: 'desert'
    },
    {
      id: 'snow', name: 'Snow',
      sky: { zenithDay: '#4b7ec2', zenithNight: '#081224', zenithSunset: '#3c4973', horizonDay: '#dce8f5', horizonNight: '#1d2f4a', horizonSunset: '#e8a898', sunDay: '#fff8ec', sunNight: '#9ec4ff', sunSunset: '#ffb088', groundDay: '#cfdbe6', groundNight: '#203147' },
      defaults: { w3d_tod: 11.5, w3d_sunAz: -28, w3d_sunEl: 32, w3d_cloud: 0.58, w3d_sunInt: 1.35, w3d_ambInt: 0.95, w3d_fog: 0.024, w3d_grassDen: 0, w3d_wind: 0.6 },
      ground: { mode: 2, colA: '#c6d6e6', colB: '#eef5fc' },
      grass: false, props: 'snow'
    },
    {
      id: 'forest', name: 'Forest',
      sky: { zenithDay: '#2e68a8', zenithNight: '#050c18', zenithSunset: '#2d3a54', horizonDay: '#b4cdb8', horizonNight: '#13222e', horizonSunset: '#d98a55', sunDay: '#fff0cc', sunNight: '#7ea6dc', sunSunset: '#ff8a47', groundDay: '#27381f', groundNight: '#0f1b17' },
      defaults: { w3d_tod: 10.2, w3d_sunAz: -38, w3d_sunEl: 38, w3d_cloud: 0.42, w3d_sunInt: 1.3, w3d_ambInt: 0.72, w3d_fog: 0.028, w3d_grassDen: 0.55, w3d_wind: 0.65 },
      ground: { mode: 0, colA: '#202d18', colB: '#334a24' },
      grass: true, props: 'forest'
    },
    {
      id: 'beach', name: 'Beach',
      sky: { zenithDay: '#1e78d6', zenithNight: '#071126', zenithSunset: '#3b3766', horizonDay: '#cde8f2', horizonNight: '#162c47', horizonSunset: '#f7955c', sunDay: '#fff5dc', sunNight: '#9cc2f5', sunSunset: '#ff8547', groundDay: '#d4be8d', groundNight: '#222b36' },
      defaults: { w3d_tod: 16.4, w3d_sunAz: 18, w3d_sunEl: 26, w3d_cloud: 0.36, w3d_sunInt: 1.65, w3d_ambInt: 0.88, w3d_fog: 0.015, w3d_grassDen: 0, w3d_wind: 1.1 },
      ground: { mode: 3, colA: '#d9c292', colB: '#2d8da8' },
      grass: false, props: 'beach'
    },
    {
      id: 'city-street', name: 'City Street',
      sky: { zenithDay: '#3d6ea8', zenithNight: '#090d1a', zenithSunset: '#3c2e54', horizonDay: '#c2cbd4', horizonNight: '#1c2438', horizonSunset: '#e3835b', sunDay: '#fff2de', sunNight: '#84a6db', sunSunset: '#ff7d47', groundDay: '#333840', groundNight: '#141924' },
      defaults: { w3d_tod: 17.6, w3d_sunAz: -22, w3d_sunEl: 19, w3d_cloud: 0.5, w3d_sunInt: 1.35, w3d_ambInt: 0.82, w3d_fog: 0.021, w3d_grassDen: 0, w3d_wind: 0.35 },
      ground: { mode: 4, colA: '#2c3037', colB: '#59606b' },
      grass: false, props: 'city'
    },
    {
      id: 'empty-studio', name: 'Empty Studio',
      sky: { zenithDay: '#49505c', zenithNight: '#14171f', zenithSunset: '#49505c', horizonDay: '#d8dde3', horizonNight: '#282d38', horizonSunset: '#d8dde3', sunDay: '#ffffff', sunNight: '#c4d4eb', sunSunset: '#ffffff', groundDay: '#bfc6cf', groundNight: '#242933' },
      defaults: { w3d_tod: 12.5, w3d_sunAz: 30, w3d_sunEl: 48, w3d_cloud: 0, w3d_sunInt: 1.25, w3d_ambInt: 1.15, w3d_fog: 0.011, w3d_grassDen: 0, w3d_wind: 0 },
      ground: { mode: 5, colA: '#b8c0ca', colB: '#dde2e8' },
      grass: false, props: 'none'
    }
  ];

  const thumbCache = new Map();
  let impState = null; // current import dialog state

  function getPreset(id) {
    return PRESETS.find(p => p.id === id) || null;
  }

  function getCustomEnvMeta(id) {
    if (!window.kfPacks || typeof kfPacks.getInstalled !== 'function') return null;
    const inst = kfPacks.getInstalled()[id];
    return (inst && inst.manifest && inst.manifest.envPack) ? inst : null;
  }

  function getEnvConfig(layer) {
    const id = (layer && layer.w3d_envId) || 'aerial-field';
    const pre = getPreset(id);
    if (pre) return { isCustom: false, id: pre.id, preset: pre };
    const cust = getCustomEnvMeta(id);
    if (cust) return { isCustom: true, id, custom: cust, preset: PRESETS[0] };
    return { isCustom: false, id: 'aerial-field', preset: PRESETS[0] };
  }

  /* ---- Procedural Thumbnail for Built-in Presets ---- */
  function makePresetThumb(p) {
    if (thumbCache.has(p.id)) return thumbCache.get(p.id);
    const c = document.createElement('canvas'); c.width = 200; c.height = 112;
    const g = c.getContext('2d');
    const sg = g.createLinearGradient(0, 0, 0, 66);
    sg.addColorStop(0, p.sky.zenithDay);
    sg.addColorStop(1, p.sky.horizonDay);
    g.fillStyle = sg; g.fillRect(0, 0, 200, 68);

    // Sun glow
    if (p.id !== 'empty-studio') {
      const sx = 148, sy = 36;
      const rg = g.createRadialGradient(sx, sy, 2, sx, sy, 28);
      rg.addColorStop(0, p.sky.sunDay);
      rg.addColorStop(0.35, 'rgba(255,244,210,0.45)');
      rg.addColorStop(1, 'rgba(255,244,210,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 200, 68);
    }

    // Ground
    const gg = g.createLinearGradient(0, 62, 0, 112);
    gg.addColorStop(0, p.sky.horizonDay);
    gg.addColorStop(0.24, p.ground.colB);
    gg.addColorStop(1, p.ground.colA);
    g.fillStyle = gg; g.fillRect(0, 62, 200, 50);

    // Simple iconic silhouettes per preset
    if (p.id === 'desert') {
      g.fillStyle = '#c99c61';
      g.beginPath(); g.moveTo(0, 74); g.quadraticCurveTo(55, 54, 120, 72); g.quadraticCurveTo(165, 62, 200, 70); g.lineTo(200, 112); g.lineTo(0, 112); g.fill();
    } else if (p.id === 'forest' || p.id === 'snow') {
      g.fillStyle = p.id === 'snow' ? '#4d6b80' : '#1b3019';
      for (let i = 0; i < 9; i++) {
        const x = 14 + i * 22, h = 18 + (i % 3) * 8;
        g.beginPath(); g.moveTo(x, 66 - h); g.lineTo(x - 9, 68); g.lineTo(x + 9, 68); g.fill();
      }
    } else if (p.id === 'beach') {
      g.fillStyle = '#2d8da8'; g.fillRect(0, 64, 200, 14);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, 77, 200, 2);
    } else if (p.id === 'city-street') {
      g.fillStyle = '#3c4554';
      [14, 34, 60, 126, 152, 174].forEach((x, i) => { const h = 20 + (i % 3) * 14; g.fillRect(x, 66 - h, 16, h); });
      g.fillStyle = '#d4c36a';
      g.beginPath(); g.moveTo(96, 112); g.lineTo(99, 68); g.lineTo(101, 68); g.lineTo(104, 112); g.fill();
    } else if (p.id === 'aerial-field') {
      g.strokeStyle = '#6a8f3e'; g.lineWidth = 1.4;
      for (let i = 0; i < 36; i++) {
        const x = (i * 19) % 200, y = 78 + (i * 7) % 30;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 9); g.stroke();
      }
    }
    const url = c.toDataURL('image/jpeg', 0.8);
    thumbCache.set(p.id, url);
    return url;
  }

  /* ---- Procedural Instanced Props for Built-in Environments ---- */
  function clearProps(st) {
    if (!st.envProps) return;
    st.scene.remove(st.envProps);
    st.envProps.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
    st.envProps = null;
    st.envPropsKind = null;
  }

  function syncProps(st, kind) {
    if (st.envPropsKind === kind) return;
    clearProps(st);
    st.envPropsKind = kind;
    if (!kind || kind === 'none') return;

    const grp = new THREE.Group();
    const patchFog = window.kfW3D && kfW3D.patchAerialFog;
    const rng = (a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(8821);
    const dummy = new THREE.Object3D();

    if (kind === 'forest' || kind === 'snow') {
      const N = 46;
      const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6);
      trunkGeo.translate(0, 1.1, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#473626', roughness: 0.95 });
      if (patchFog) patchFog(trunkMat, st.u);
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);

      const leafGeo = new THREE.ConeGeometry(1.5, 4.8, 7);
      leafGeo.translate(0, 4.1, 0);
      const leafMat = new THREE.MeshStandardMaterial({ color: kind === 'snow' ? '#b8ccd9' : '#254223', roughness: 0.88 });
      if (patchFog) patchFog(leafMat, st.u);
      const leaves = new THREE.InstancedMesh(leafGeo, leafMat, N);
      trunks.castShadow = leaves.castShadow = true;
      trunks.receiveShadow = leaves.receiveShadow = true;

      for (let i = 0; i < N; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = 8.5 + rng() * 34;
        const sc = 0.75 + rng() * 0.95;
        dummy.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(sc, sc * (0.9 + rng() * 0.4), sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        leaves.setMatrixAt(i, dummy.matrix);
      }
      trunks.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
      grp.add(trunks, leaves);
    } else if (kind === 'desert' || kind === 'beach') {
      const N = 28;
      const geo = new THREE.DodecahedronGeometry(0.75, 0);
      const mat = new THREE.MeshStandardMaterial({ color: kind === 'desert' ? '#9e7648' : '#8d877a', roughness: 0.92 });
      if (patchFog) patchFog(mat, st.u);
      const rocks = new THREE.InstancedMesh(geo, mat, N);
      rocks.castShadow = rocks.receiveShadow = true;
      for (let i = 0; i < N; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = 7.5 + rng() * 36;
        const sx = 0.6 + rng() * 1.8, sy = 0.35 + rng() * 0.9, sz = 0.6 + rng() * 1.7;
        dummy.position.set(Math.cos(ang) * rad, sy * 0.3, Math.sin(ang) * rad);
        dummy.rotation.set(rng(), rng() * 6, rng());
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      grp.add(rocks);
    } else if (kind === 'city') {
      const N = 34;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.72, metalness: 0.18 });
      if (patchFog) patchFog(mat, st.u);
      const blds = new THREE.InstancedMesh(geo, mat, N);
      blds.castShadow = blds.receiveShadow = true;
      for (let i = 0; i < N; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const row = Math.floor(i / 2);
        const z = (row - 8) * 7.2 + (rng() - 0.5) * 1.6;
        const w = 4.2 + rng() * 3.8, h = 6 + rng() * 20, d = 4.5 + rng() * 3.5;
        dummy.position.set(side * (9.5 + w * 0.5 + rng() * 4), 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        blds.setMatrixAt(i, dummy.matrix);
      }
      blds.instanceMatrix.needsUpdate = true;
      grp.add(blds);
    }

    st.scene.add(grp);
    st.envProps = grp;
  }

  /* ---- Downscale Oversized Textures on GPU Load ---- */
  function downscaleTex(tex, maxDim) {
    if (!tex || !tex.image) return;
    const img = tex.image;
    const w = img.naturalWidth || img.videoWidth || img.width || 0;
    const h = img.naturalHeight || img.videoHeight || img.height || 0;
    if (w <= maxDim && h <= maxDim) return;
    const sc = maxDim / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
    const c = document.createElement('canvas'); c.width = nw; c.height = nh;
    c.getContext('2d').drawImage(img, 0, 0, nw, nh);
    tex.image = c;
    tex.needsUpdate = true;
  }

  /* ---- Sync Custom Imported Environment GLB inside st.scene ---- */
  function clearCustomEnv(st) {
    if (st.customEnvRoot) {
      st.scene.remove(st.customEnvRoot);
      st.customEnvRoot.traverse(c => {
        if (c.geometry) c.geometry.dispose();
        const ms = Array.isArray(c.material) ? c.material : (c.material ? [c.material] : []);
        ms.forEach(m => { ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); });
      });
      st.customEnvRoot = null;
    }
    st.customEnvId = null;
  }

  function syncCustomEnv(st, envId, customMeta) {
    if (st.customEnvId === envId) return;
    clearCustomEnv(st);
    st.customEnvId = envId;
    if (!customMeta || !window.kfPacks || typeof kfPacks.readPackFile !== 'function') return;

    const glbFile = (customMeta.manifest.files || []).find(f => /\.glb$/i.test(f));
    if (!glbFile) return;
    const maxTex = (customMeta.envCfg && customMeta.envCfg.maxTexSize) || MAX_TEX;
    const patchFog = window.kfW3D && kfW3D.patchAerialFog;

    (async () => {
      try {
        const u8 = await kfPacks.readPackFile(envId, glbFile);
        if (!u8 || st.customEnvId !== envId) return;
        const buf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
        new THREE.GLTFLoader().parse(buf, '', gltf => {
          if (st.customEnvId !== envId) return;
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) return;
          root.traverse(c => {
            if (!c.isMesh) return;
            c.castShadow = true; c.receiveShadow = true;
            const fix = m => {
              if (!m) return m;
              let out = m;
              if (m.isMeshBasicMaterial) {
                out = new THREE.MeshStandardMaterial({
                  color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
                  map: m.map || null, transparent: m.transparent, opacity: m.opacity,
                  side: m.side, roughness: 0.78, metalness: 0.08
                });
                m.dispose();
              }
              ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'].forEach(k => { if (out[k]) downscaleTex(out[k], maxTex); });
              if (st.scene.environment && !out.envMap && 'envMap' in out) out.envMap = st.scene.environment;
              if (patchFog) patchFog(out, st.u);
              return out;
            };
            c.material = Array.isArray(c.material) ? c.material.map(fix) : fix(c.material);
          });
          st.scene.add(root);
          st.customEnvRoot = root;
          if (typeof evaluateAll === 'function') evaluateAll();
        });
      } catch (e) { console.warn('Custom env load failed:', e); }
    })();
  }

  /* ---- Called Every Frame by js/76 syncAndRender ---- */
  function syncSceneEnv(st, layer) {
    const info = getEnvConfig(layer);
    const pre = info.preset;
    const g = pre.ground || { mode: 0, colA: '#29381c', colB: '#405926' };
    if (st.u.uGroundMode) st.u.uGroundMode.value = g.mode;
    if (st.u.uGroundColA) st.u.uGroundColA.value.set(g.colA);
    if (st.u.uGroundColB) st.u.uGroundColB.value.set(g.colB);

    if (info.isCustom) {
      clearProps(st);
      syncCustomEnv(st, info.id, info.custom);
      const hideGnd = info.custom.envCfg && info.custom.envCfg.hideGround === true;
      st.ground.visible = !hideGnd;
      st.ground.position.y = -0.04;
      const useGrass = Boolean(info.custom.envCfg && info.custom.envCfg.grass === true);
      if (st.grassGroup) st.grassGroup.visible = useGrass;
      return { useGrass };
    } else {
      clearCustomEnv(st);
      syncProps(st, pre.props || 'none');
      st.ground.visible = true;
      st.ground.position.y = 0;
      if (st.grassGroup) st.grassGroup.visible = Boolean(pre.grass);
      return { useGrass: Boolean(pre.grass) };
    }
  }

  function getSkyPalette(layer) {
    const info = getEnvConfig(layer);
    if (info.isCustom && info.custom.envCfg && info.custom.envCfg.sky) return info.custom.envCfg.sky;
    return info.preset.sky;
  }

  /* ---- Apply Environment to Layer ---- */
  function selectEnvironment(sel, envId) {
    if (!sel) return;
    pushHistory();
    sel.w3d_envId = envId;
    const pre = getPreset(envId);
    const cust = !pre ? getCustomEnvMeta(envId) : null;
    const defs = (pre && pre.defaults) || (cust && cust.envCfg && cust.envCfg.defaults) || null;
    if (defs) Object.assign(sel, defs);
    syncHierarchyAndTransforms();
    saveProjects();
    if (window.kfW3D) kfW3D.openPanel();
  }

  /* ---- Snapshot Thumbnail of Validated GLB Using Shared Renderer ---- */
  function snapGlbThumb(root) {
    try {
      const r = window.kfW3D && kfW3D.getRenderer && kfW3D.getRenderer();
      if (!r) return makePresetThumb(PRESETS[6]);
      const w = 200, h = 112;
      const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const sc = new THREE.Scene();
      sc.background = new THREE.Color('#2c3e55');
      sc.add(new THREE.HemisphereLight(0xdceeff, 0x3b4238, 0.95));
      const dl = new THREE.DirectionalLight(0xfff4d8, 1.35);
      dl.position.set(10, 16, 12); sc.add(dl);
      sc.add(root);

      const box = new THREE.Box3().setFromObject(root);
      const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
      box.getSize(sz); box.getCenter(ctr);
      const d = Math.max(sz.x, sz.y, sz.z, 2) * 1.15;
      const cam = new THREE.PerspectiveCamera(45, w / h, 0.1, Math.max(200, d * 12));
      cam.position.set(ctr.x + d * 0.72, ctr.y + d * 0.42, ctr.z + d * 0.85);
      cam.lookAt(ctr);

      const prevRT = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.clear(true, true, true);
      r.render(sc, cam);
      const pix = new Uint8Array(w * h * 4);
      r.readRenderTargetPixels(rt, 0, 0, w, h, pix);
      r.setRenderTarget(prevRT);
      sc.remove(root);
      rt.dispose();

      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      const imgData = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const srcRow = (h - 1 - y) * w * 4;
        imgData.data.set(pix.subarray(srcRow, srcRow + w * 4), y * w * 4);
      }
      ctx.putImageData(imgData, 0, 0);
      return c.toDataURL('image/jpeg', 0.82);
    } catch (_) {
      return makePresetThumb(PRESETS[6]);
    }
  }

  /* ---- Validate Uploaded .glb / .gltf / .zip ---- */
  async function validateFile(file) {
    const res = {
      file, name: file.name.replace(/\.(glb|gltf|zip)$/i, '').slice(0, 26) || 'Custom Scene',
      bytes: file.size, glbBytes: null, envJson: {}, checks: [], ok: false,
      canDownscale: false, downscaled: false, maxTexFound: 0, tris: 0, thumb: ''
    };
    const add = (label, status, msg) => res.checks.push({ label, status, msg });

    // 1. File size
    const mb = file.size / (1024 * 1024);
    if (file.size > MAX_BYTES) add('File size', 'fail', `${mb.toFixed(1)} MB exceeds 25 MB limit`);
    else add('File size', 'pass', `${mb < 1 ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : mb.toFixed(2) + ' MB'} (max 25 MB)`);

    // 2. Archive / Script check
    const lower = file.name.toLowerCase();
    try {
      const rawBuf = await file.arrayBuffer();
      if (lower.endsWith('.zip')) {
        if (!window.kfPacks || typeof kfPacks.unzipBytes !== 'function') throw new Error('ZIP reader unavailable');
        const files = await kfPacks.unzipBytes(rawBuf);
        const glbName = Object.keys(files).find(k => /(^|\/)scene\.glb$/i.test(k)) || Object.keys(files).find(k => /\.(glb|gltf)$/i.test(k));
        if (!glbName) throw new Error('ZIP must contain scene.glb (or a .glb file)');
        res.glbBytes = files[glbName];
        const envName = Object.keys(files).find(k => /(^|\/)env\.json$/i.test(k));
        if (envName) {
          const txt = new TextDecoder().decode(files[envName]);
          if (/<script|javascript:|eval\(|new Function/i.test(txt)) throw new Error('Scripts are not allowed in env.json');
          res.envJson = JSON.parse(txt);
        }
        add('No scripts', 'pass', 'Archive clean — data only');
      } else if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
        res.glbBytes = new Uint8Array(rawBuf);
        add('No scripts', 'pass', 'GLB/GLTF data file');
      } else {
        throw new Error('Use .glb, .gltf, or .zip (scene.glb + optional env.json)');
      }
    } catch (e) {
      add('No scripts / format', 'fail', e.message || 'Invalid file');
      return res;
    }

    // 3. Parse GLB for triangles, texture dimensions, Y-up / metres
    try {
      const buf = res.glbBytes.buffer.slice(res.glbBytes.byteOffset, res.glbBytes.byteOffset + res.glbBytes.byteLength);
      const gltf = await new Promise((resolve, reject) => new THREE.GLTFLoader().parse(buf, '', resolve, reject));
      const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
      if (!root) throw new Error('No 3D scene found in file');

      let tris = 0, maxTex = 0, bigTexCount = 0;
      const seenTex = new Set();
      root.traverse(c => {
        if (!c.isMesh) return;
        const g = c.geometry;
        if (g) {
          if (g.index) tris += Math.floor(g.index.count / 3);
          else if (g.attributes && g.attributes.position) tris += Math.floor(g.attributes.position.count / 3);
        }
        const ms = Array.isArray(c.material) ? c.material : [c.material];
        ms.forEach(m => {
          if (!m) return;
          ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'].forEach(k => {
            const t = m[k];
            if (!t || !t.image || seenTex.has(t.uuid)) return;
            seenTex.add(t.uuid);
            const tw = t.image.naturalWidth || t.image.width || 0;
            const th = t.image.naturalHeight || t.image.height || 0;
            const md = Math.max(tw, th);
            if (md > maxTex) maxTex = md;
            if (md > MAX_TEX) bigTexCount++;
          });
        });
      });

      res.tris = tris;
      res.maxTexFound = maxTex;
      if (tris >= MAX_TRIS) add('Triangles', 'fail', `${tris.toLocaleString()} triangles (must be under 150,000)`);
      else add('Triangles', 'pass', `${tris.toLocaleString()} triangles (under 150k)`);

      if (bigTexCount > 0) {
        res.canDownscale = true;
        add('Textures', 'fail', `${bigTexCount} texture(s) up to ${maxTex}px (max 2048px)`);
      } else {
        add('Textures', 'pass', maxTex ? `Max ${maxTex}px (within 2048px)` : 'No oversized textures');
      }

      const box = new THREE.Box3().setFromObject(root);
      const sz = new THREE.Vector3(); box.getSize(sz);
      const span = Math.max(sz.x, sz.y, sz.z);
      if (span > 600 || span < 0.2) add('Y-up & metres', 'warn', `Bounds ${sz.x.toFixed(1)}×${sz.y.toFixed(1)}×${sz.z.toFixed(1)}m — check metre scale`);
      else add('Y-up & metres', 'pass', `${sz.x.toFixed(1)}×${sz.y.toFixed(1)}×${sz.z.toFixed(1)}m (Y-up)`);

      res.thumb = snapGlbThumb(root);
      // Dispose temp geometry/textures
      root.traverse(c => {
        if (c.geometry) c.geometry.dispose();
        const ms = Array.isArray(c.material) ? c.material : (c.material ? [c.material] : []);
        ms.forEach(m => { ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); });
      });
    } catch (e) {
      add('GLB parse', 'fail', e.message || 'Could not parse GLB');
    }

    res.ok = res.checks.every(c => c.status !== 'fail');
    return res;
  }

  /* ---- "+ Import Environment" Modal Sheet ---- */
  function closeImportSheet() {
    const sh = document.getElementById('w3dEnvSheet');
    if (sh) sh.classList.remove('open');
    impState = null;
  }

  function renderImportSheet(sel) {
    const sh = document.getElementById('w3dEnvSheet');
    if (!sh) return;
    sh.classList.add('open');
    const st = impState;

    sh.innerHTML = `
      <div class="k-card w3e-dialog">
        <div class="w3e-head">
          <strong class="w3e-title">Import Environment</strong>
          <button class="k-btn w3e-x" id="w3eClose" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="k-well w3e-rules">
          <div class="k-label">Rules</div>
          <ul class="w3e-rlist">
            <li>Format: <b>.glb</b>, <b>.gltf</b>, or <b>.zip</b> (scene.glb + optional env.json)</li>
            <li>Size: <b>max 25 MB</b> · Mesh: <b>under 150k triangles</b></li>
            <li>Textures: <b>max 2048px</b> (auto-downscale available)</li>
            <li>Coordinates: <b>Y-up, metres</b> · Security: <b>No scripts</b></li>
          </ul>
        </div>
        <button class="k-btn primary" id="w3ePickBtn">${st && st.file ? 'Choose Another File' : 'Select .glb / .gltf / .zip'}</button>
        ${st && st.loading ? '<div class="fxs-sub">Checking file, triangles & textures…</div>' : ''}
        ${st && !st.loading && st.checks ? `
          <div class="w3e-prev">
            ${st.thumb ? `<img class="w3e-thumb" src="${st.thumb}" alt="Preview"/>` : ''}
            <div class="w3e-name-wrap">
              <label class="k-label" for="w3eNameInp">Environment Name</label>
              <input class="k-well w3e-inp" id="w3eNameInp" type="text" value="${escapeHtml(st.name)}" maxlength="32"/>
            </div>
          </div>
          <div class="w3e-checks">
            ${st.checks.map(c => `<div class="w3e-chk ${c.status}"><span>${escapeHtml(c.label)}</span><small>${escapeHtml(c.msg)}</small></div>`).join('')}
          </div>
          ${st.canDownscale && !st.downscaled ? `<button class="k-btn primary" id="w3eDownscaleBtn">Auto-Downscale Textures to 2048px</button>` : ''}
          <div class="w3e-foot">
            <button class="k-btn" id="w3eCancelBtn">Cancel</button>
            <button class="k-btn primary" id="w3eSaveBtn"${st.ok ? '' : ' disabled'}>Save Local Pack</button>
          </div>
        ` : ''}
      </div>
    `;

    sh.onclick = e => { if (e.target === sh) closeImportSheet(); };
    sh.querySelector('#w3eClose').onclick = closeImportSheet;
    const cancel = sh.querySelector('#w3eCancelBtn');
    if (cancel) cancel.onclick = closeImportSheet;

    sh.querySelector('#w3ePickBtn').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.glb,.gltf,.zip,model/gltf-binary,application/zip';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        impState = { file: f, loading: true };
        renderImportSheet(sel);
        impState = await validateFile(f);
        renderImportSheet(sel);
      };
      inp.click();
    };

    const nameInp = sh.querySelector('#w3eNameInp');
    if (nameInp && st) nameInp.oninput = () => { st.name = nameInp.value; };

    const dsBtn = sh.querySelector('#w3eDownscaleBtn');
    if (dsBtn && st) {
      dsBtn.onclick = () => {
        st.downscaled = true;
        st.envJson = Object.assign({}, st.envJson, { maxTexSize: MAX_TEX });
        st.checks = st.checks.map(c => c.label === 'Textures'
          ? { label: 'Textures', status: 'pass', msg: 'Auto-downscale to 2048px enabled on load' }
          : c);
        st.ok = st.checks.every(c => c.status !== 'fail');
        renderImportSheet(sel);
        if (typeof showToast === 'function') showToast('Textures set to auto-downscale to 2048px');
      };
    }

    const saveBtn = sh.querySelector('#w3eSaveBtn');
    if (saveBtn && st && st.ok) {
      saveBtn.onclick = async () => {
        if (!window.kfPacks || typeof kfPacks.saveLocalPack !== 'function') return;
        const cleanName = (st.name || 'Custom Scene').trim() || 'Custom Scene';
        const id = 'env-' + Date.now().toString(36);
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving…';
        try {
          const envCfg = Object.assign({ maxTexSize: MAX_TEX }, st.envJson || {});
          const files = {
            'scene.glb': st.glbBytes,
            'env.json': new TextEncoder().encode(JSON.stringify(envCfg))
          };
          await kfPacks.saveLocalPack({
            id, name: cleanName, type: 'scene', envPack: true,
            thumb: st.thumb, envCfg,
            summary: `Imported 3D environment (${st.tris.toLocaleString()} tris)`
          }, files);
          closeImportSheet();
          selectEnvironment(sel, id);
          if (typeof showToast === 'function') showToast(`Saved "${cleanName}" as local pack`);
        } catch (e) {
          saveBtn.disabled = false; saveBtn.textContent = 'Save Local Pack';
          if (typeof showToast === 'function') showToast(e.message || 'Save failed');
        }
      };
    }
  }

  /* ---- Render Environment Picker Cards inside 3D Scene -> Scene Tab ---- */
  function renderEnvPicker(body, sel) {
    const curId = sel.w3d_envId || 'aerial-field';
    const sec = document.createElement('div');
    sec.className = 'w3e-sec';
    sec.innerHTML = `
      <div class="w3e-bar">
        <span class="k-label">Environment</span>
        <button class="k-btn primary w3e-imp-btn" id="w3eOpenImp">+ Import Environment</button>
      </div>
      <div class="w3e-grid" id="w3eGrid"></div>
    `;
    sec.querySelector('#w3eOpenImp').onclick = () => {
      impState = null;
      renderImportSheet(sel);
    };

    const grid = sec.querySelector('#w3eGrid');
    const customPacks = (window.kfPacks && typeof kfPacks.listLocalScenePacks === 'function') ? kfPacks.listLocalScenePacks() : [];

    PRESETS.forEach(p => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'k-card w3e-card' + (curId === p.id ? ' active' : '');
      card.innerHTML = `
        <img class="w3e-img" src="${makePresetThumb(p)}" alt="${escapeHtml(p.name)}"/>
        <span class="w3e-lbl">${escapeHtml(p.name)}</span>
      `;
      card.onclick = () => selectEnvironment(sel, p.id);
      grid.appendChild(card);
    });

    customPacks.forEach(cp => {
      const m = cp.manifest;
      const wrap = document.createElement('div');
      wrap.className = 'k-card w3e-card w3e-custom' + (curId === m.id ? ' active' : '');
      wrap.innerHTML = `
        <img class="w3e-img" src="${cp.thumb || makePresetThumb(PRESETS[6])}" alt="${escapeHtml(m.name)}"/>
        <div class="w3e-crow">
          <span class="w3e-lbl">${escapeHtml(m.name)}</span>
          <div class="w3e-cacts">
            <button class="w3e-ico" data-cact="ren" title="Rename" aria-label="Rename"><svg width="14" height="14" viewBox="0 0 24 24"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
            <button class="w3e-ico danger" data-cact="del" title="Delete" aria-label="Delete"><svg width="14" height="14" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>
          </div>
        </div>
      `;
      wrap.onclick = e => {
        if (e.target.closest('[data-cact]')) return;
        selectEnvironment(sel, m.id);
      };
      wrap.querySelector('[data-cact="ren"]').onclick = e => {
        e.stopPropagation();
        const next = prompt('Rename environment', m.name);
        if (!next || !next.trim()) return;
        if (window.kfPacks && kfPacks.renameLocalPack) {
          kfPacks.renameLocalPack(m.id, next.trim());
          if (window.kfW3D) kfW3D.openPanel();
        }
      };
      wrap.querySelector('[data-cact="del"]').onclick = async e => {
        e.stopPropagation();
        if (!confirm(`Delete "${m.name}"?`)) return;
        if (window.kfPacks && kfPacks.removePack) await kfPacks.removePack(m.id);
        if (sel.w3d_envId === m.id) selectEnvironment(sel, 'aerial-field');
        else if (window.kfW3D) kfW3D.openPanel();
      };
      grid.appendChild(wrap);
    });

    body.appendChild(sec);
  }

  window.kfW3DEnv = {
    PRESETS, getPreset, getEnvConfig, getSkyPalette,
    syncSceneEnv, renderEnvPicker, closeImportSheet
  };
})();
