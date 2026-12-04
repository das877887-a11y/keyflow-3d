# KEYFLOW 3D — Full Bug & Security Audit

Audited with Ponytail Bug Hunter (runtime, WebGL/Three.js, mobile touch, memory leaks) + Bug Bounty Hunter (XSS, code execution, Capacitor/Play Store security).
Mark items `[x]` as we fix and verify each one.

---

## Must Fix (Security, Crashes & Broken Features)

- [x] **#1 Arbitrary JS execution via `new Function()` in Range Expressions** (`js/38-text-range-animator.js:333,363`)
  - **Trigger:** Import a `.keyflow.json` containing a malicious `amountExpr` or `expr` string.
  - **Why:** `new Function(...)` runs raw JS on every frame; critical security risk in Capacitor/Play Store builds.
  - **Fix:** Replace `new Function` with a safe math-only expression parser (like `evalExprString` in `js/21` extended for `Math.sin/cos/abs`, `time`, `textIndex`, `textTotal`, `value`).

- [x] **#2 Stored DOM XSS via unescaped `.keyflow.json` fields** (`js/07:169`, `js/10:349,354,373`, `js/13:164,221,227`, `js/25:39`, `js/26:610,632`, `js/27:145,235,239`, `js/28:802,892`, `js/30:278`, `js/31:1280,1386`, `js/32:297`, `js/34:1346,1348,1458`, `js/38:610,1317`)
  - **Trigger:** Import a crafted `.keyflow.json` with payloads in `thumbSrc`, `coverThumb`, `id`, `color`, `glowColor`, `bgColor`, `strokeColor`, `m.color`, `m.name`, or `cp.name`.
  - **Why:** Values are interpolated directly into `innerHTML` / `style=""` without `escapeHtml()` or hex/URL validation.
  - **Fix:** Add `safeColor(hex)` and `safeImgUrl(url)` helpers in `js/01`, and wrap all dynamic `innerHTML` attributes with `escapeHtml()`.

- [x] **#3 Roto Brush never activates on video layers** (`js/34-mask-panel.js:1053,1474,1867`)
  - **Trigger:** Select a video layer, open Mask -> Roto tab.
  - **Why:** Checks `sel.type === 'media' && sel.mediaKind === 'video'`, but video layers use `sel.type === 'video'`.
  - **Fix:** Change all three checks to `sel.type === 'video'`.

- [x] **#4 Mask overlay & touch ignore layer transforms/3D** (`js/34-mask-panel.js:774-787`)
  - **Trigger:** Move, scale, or rotate a layer, then edit its Mask.
  - **Why:** `mkGetLayerMesh` references `layerObjects` (app uses `objectMap`) and `mkActiveCamera` references `activeCam`/`sceneCamera` (app uses `mainCamera`).
  - **Fix:** Point `mkGetLayerMesh` to `objectMap` and `mkActiveCamera` to `app.free3DMode ? orbitCamera : mainCamera`.

- [x] **#5 Mask coordinates hardcoded to 1920x1080** (`js/34-mask-panel.js:286-290`)
  - **Trigger:** Create a mask on a `9:16` or `1:1` project.
  - **Why:** `mkCompDims()` reads `p.width`/`p.height` (which don't exist) instead of `computeResolutionDims(...)`.
  - **Fix:** Return `computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p')`.

- [x] **#6 Vector pen & point dragging miss when viewport is zoomed** (`js/28-vector-panel.js:231-246,328-330`)
  - **Trigger:** Zoom viewport via Guides menu (e.g. 200%), then tap/drag a vector path.
  - **Why:** `getBoundingClientRect()` is scaled by CSS `guidesState.zoom`, while `vcCompToScreen`/`vcScreenToComp` divide by unscaled `clientWidth`/`clientHeight`.
  - **Fix:** Divide `sx`/`sy` by `guidesState.zoom || 1` inside `vcHandleViewportDown`.

- [x] **#7 Deleting a video layer leaks decoders & `ImageBitmap` RAM** (`js/12-create-layer-handlers.js:121-133`)
  - **Trigger:** Add and delete several video clips in one session on Android.
  - **Why:** `deleteSelectedLayer()` only pauses `rm.el` and clears `src`; it never closes `rm.fc` bitmaps, stops `rm.warmEl`/`rm.aEl`, disposes `rm.cacheTex`, or clears seek timers.
  - **Fix:** Extract a shared `disposeRuntimeEntry(rm)` helper in `js/04` and call it from both `clearRuntimeMedia()` and `deleteSelectedLayer()`.

- [x] **#8 Circular parenting crashes `updateMatrixWorld`** (`js/04-three-js-scene-engine.js:923-924`)
  - **Trigger:** Import a `.keyflow.json` where layer A has `parentId: B` and layer B has `parentId: A` (or self-parented).
  - **Why:** `syncHierarchyAndTransforms()` adds `obj` to `targetParent` without cycle detection.
  - **Fix:** Guard `targetParent` with a cycle check (reuse `parIsDescendant` logic) before calling `targetParent.add(obj)`.

---

## Should Fix (Leaks, Lag & Keyframe Desyncs)

- [x] **#9 Moving a text clip leaves Range/Flow `propKfs` behind** (`js/10:575`, `js/14:180,326-332`)
  - **Trigger:** Drag a text clip or use "Move Clip to Playhead" when it has Range or Flow `propKfs`.
  - **Why:** Only `strengthKfs` is shifted; `a.propKfs` timestamps stay at old positions.
  - **Fix:** Shift every array inside `a.propKfs` alongside `a.strengthKfs`.

- [x] **#10 Pasting/cloning layers leaves Animator & Mask keyframes unshifted** (`js/24-layers-menu.js:64-66,97-99`)
  - **Trigger:** Copy and paste a text or masked layer to a different playhead time.
  - **Why:** `lmPasteLayers()` only shifts `copy.keyframes`, not `copy.animators` or `copy.masks[i].kf`.
  - **Fix:** Shift `strengthKfs`, `propKfs`, and `mask.kf` by `delta`.

- [x] **#11 Dragging a keyframe hides `range` & `propKfs` diamonds** (`js/14-direct-viewport-bounding-box.js:300-304`)
  - **Trigger:** Hold and drag any keyframe on a text clip with Range animators.
  - **Why:** Live redraw during `kfDrag` only renders `flow` `strengthKfs`.
  - **Fix:** Reuse the same `allFlowEntries` logic from `js/10:356-374`.

- [x] **#12 `saveProjects()` runs at 60fps during vector point dragging** (`js/28-vector-panel.js:79,353,402,469,726`)
  - **Trigger:** Drag a vector anchor point or tangent handle on mobile.
  - **Why:** `vcRebuild()` calls `saveProjects()` on every `pointermove`, serializing the whole project to `localStorage` 60 times/sec.
  - **Fix:** Add a `save = true` flag to `vcRebuild(sel, save)` — pass `false` during `onMove` and call `saveProjects()` once in `onUp`.

- [x] **#13 Unrevoked `blob:` URLs & lingering probe decoders** (`js/01:138`, `js/08:108,126,214-253`)
  - **Trigger:** Add/reopen video or audio clips across sessions.
  - **Why:** `URL.createObjectURL()` is never revoked, and `probeVideoInfo`/`probeMediaDuration` never call `v.removeAttribute('src'); v.load()`.
  - **Fix:** Clean up temporary `<video>`/`<audio>` elements in `probe*` and track/revoke blob URLs on project close.

- [x] **#14 Pre-render `entry.aEl` audio elements never cleaned up** (`js/40-pre-render.js:278`, `js/04:89`)
  - **Trigger:** Pre-render a project with video, then close project or delete the layer.
  - **Why:** `clearRuntimeMedia()` never pauses or clears `src` on `m.aEl`.
  - **Fix:** Clean up `m.aEl` inside `disposeRuntimeEntry()`.

- [x] **#15 3D Studio texture leaks (`d3TexCache` & `s3d.envTex`)** (`js/31-3d-studio.js:5,315-324,1461-1472`)
  - **Trigger:** Swap material images or reflection images in 3D Studio.
  - **Why:** `d3TexCache` never evicts/disposes old textures, and `s3d.envTex` is replaced without `.dispose()`.
  - **Fix:** Dispose old `s3d.envTex` before replacing/clearing, and cap `d3TexCache` size with disposal on eviction.

- [x] **#16 Texture leak on rapid `buildLayerVisual` / `ensureMediaElement`** (`js/04-three-js-scene-engine.js:161-174,573-581`)
  - **Trigger:** Swap media source or rapidly rebuild a photo layer while `img.onload` is in flight.
  - **Why:** `ensureMediaElement` overwrites old `runtimeMedia` entries without disposing, and `img.onload` checks `objectMap.get(layer.id) !== group` even though `group` is reused.
  - **Fix:** Dispose previous entry before overwriting, and guard `img.onload` with a generation counter or `mat.uniforms.uMap.value` check.

- [x] **#17 Silent `localStorage` quota failure** (`js/01:157`, `js/26:58-60`)
  - **Trigger:** Save a large project or import a large `.ttf`/`.otf` font (>5MB).
  - **Why:** `catch (e) {}` swallows `QuotaExceededError` silently, causing silent data loss on reload.
  - **Fix:** Show a `showToast('Storage full — remove unused media/fonts')` warning on `QuotaExceededError`.

- [x] **#18 3D Text animators flatten 3D extrusion shading** (`js/26-text-panel.js:252-266`)
  - **Trigger:** Enable 3D on a text layer that has an animator.
  - **Why:** `updateAnimatedTextLayer()` overwrites `uMap` on every child mesh with `frontTex`, replacing the darker `backTex` slices.
  - **Fix:** Only update front mesh with `frontTex` and back slices with `backTex` (or tag meshes with `userData.isBack`).

- [x] **#19 Prev/Next Keyframe buttons ignore mask keyframes** (`js/15-transport-settings-export.js:87`)
  - **Trigger:** Add mask keyframes and tap Prev/Next Keyframe.
  - **Why:** `getAllSelectedKfTimes()` reads `sel.maskKfs`, but `js/34` stores them in `sel.masks[i].kf`.
  - **Fix:** Loop through `sel.masks` and collect `m.kf` times.

- [x] **#20 Applying a Layer Preset wipes the user's clipboard** (`js/24-layers-menu.js:207-208`)
  - **Trigger:** Copy a layer, then apply a saved Layer Preset.
  - **Why:** `lmOpenPresetsModal()` overwrites `lmMenuState.clipboard` to reuse `lmPasteProperties()`.
  - **Fix:** Pass `srcOverride` as an optional parameter to `lmPasteProperties(srcOverride)`.

---

## Nice to Have (Cleanup)

- [ ] **#21 Remove unused `recordVideoExport()` dead code** (`js/15-transport-settings-export.js:243-286`)
  - **Why:** Overridden by `js/35-export-screen.js`; dead code.

- [ ] **#22 Dedupe `ANIM_PRESETS` / `FLOW_PRESETS` and local Three.js bundle for Play Store** (`index.html:7-8`)
  - **Why:** `AI-INSTRUCTIONS.md` notes Three.js r128 + GLTFLoader must be bundled locally (no CDN) before wrapping with Capacitor for Google Play.

---
## Round 2 (full-code audit, Dec 2026)
- [x] R2-1 Mask kf: overlay/sliders/new kf used stale static mask (js/34 mkSyncStaticFromKf)
- [x] R2-2 Mask kf curve wiped when editing at a keyframe (js/34 mkTouchKfIfKeyframed)
- [x] R2-3 3D studio projection menu closes+reopens on button tap (js/31)
- [ ] R2-4 Project delete never frees IndexedDB media (js/07)
- [ ] R2-5 Undo keeps 30 full copies of photo data URLs (js/02)
- [ ] R2-6 Photos have no IndexedDB copy; PNG data URL >450k chars blank after reload (js/08, js/01)
- [ ] R2-7 Export Project File has no media inside (js/07)
- [ ] R2-8 Deleted DOF target layer leaves dead link (js/12)
- [ ] R2-9 Expression parser reads inherited names (js/38)
- [ ] R2-10 Import project crashes on null layer entries (js/07)
- [ ] R2-11 Dead code: dup updateViewChip (js/10), startVideoPreviewCache, startScrubCache, applySnap, spawn3D, spawnVector, setBg, gePropMeta, refreshParamsPanel
