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

- [x] **#21 Remove unused `recordVideoExport()` dead code** (`js/15-transport-settings-export.js:243-286`)
  - **Why:** Overridden by `js/35-export-screen.js`; dead code.
  - **Done:** function no longer exists in any js file (removed in R2-11).

- [x] **#22 Dedupe `ANIM_PRESETS` / `FLOW_PRESETS` and local Three.js bundle for Play Store** (`index.html:7-8`)
  - **Why:** `AI-INSTRUCTIONS.md` notes Three.js r128 + GLTFLoader must be bundled locally (no CDN) before wrapping with Capacitor for Google Play.
  - **Done:** `vendor/three.min.js` (r128) + `vendor/GLTFLoader.js` + local fonts load from `index.html`. `ANIM_PRESETS` no longer exists; only `FLOW_PRESETS` (js/37) and `TX_PRESETS` (js/39) remain.

---
## Round 2 (full-code audit, Dec 2026)
- [x] R2-1 Mask kf: overlay/sliders/new kf used stale static mask (js/34 mkSyncStaticFromKf)
- [x] R2-2 Mask kf curve wiped when editing at a keyframe (js/34 mkTouchKfIfKeyframed)
- [x] R2-3 3D studio projection menu closes+reopens on button tap (js/31)
- [x] R2-4 Project delete never frees IndexedDB media (js/07) -> deletes keys no other project uses
- [x] R2-5 Undo keeps 30 full copies of photo data URLs (js/02) -> histReplacer/histReviver
- [x] R2-6 Photos have no IndexedDB copy; PNG data URL >450k chars blank after reload (js/08, js/01)
- [x] R2-7 Export Project File has no media inside (js/07) -> embeds _media, import restores to IndexedDB
- [x] R2-8 Deleted DOF target layer leaves dead link (js/12) -> dofTargetLayerId cleared on delete
- [x] R2-9 Expression parser reads inherited names (js/38) -> hasOwnProperty checks
- [x] R2-10 Import project crashes on null layer entries (js/07) -> bad layers filtered on import
- [x] R2-11 Dead code: dup updateViewChip (js/10), startVideoPreviewCache, startScrubCache, applySnap, spawn3D, spawnVector, setBg, gePropMeta, refreshParamsPanel

---
## Round 3 (code audit, 2026-12-05)
Checks run on the whole project (js/01-48, index.html): syntax check of every js file (all pass); undefined-name scan (no real ones, `kfPR/kfPX/kfAR/kfMix/kfGuardCanvas` are `window.*` globals from js/40-45); duplicate top-level names (only IIFE-local ones, harmless); every `getElementById`/`$()` id exists in index.html or is created by JS; no duplicate ids; no `new Function`/`eval` left; no unescaped user strings in `innerHTML`; Round 1 and Round 2 fixes confirmed in code. Not every line of the ~1.1 MB of JS was read by hand: js/01, 07, 08, 45-48 were read closely, the rest by scans.

- [ ] R3-1 Silent media loss when IndexedDB is full (js/01 `saveMediaBlob`): `mediaDB.put` errors are swallowed, the layer keeps a `mediaKey` with no blob, media is gone after reload and nothing warns the user. Fix: toast on put failure.
- [ ] R3-2 Blob URLs never revoked (js/08 ~108/126 for added audio/video, js/01 `restoreProjectMedia` ~173): memory grows over a long session. #13 only fixed the probe elements. Fix: track URLs per project, revoke on project close/delete.
- [ ] R3-3 Smooth Blend/Motion render targets freed late (js/47 and js/48 `tick`): both return early when `app.project` is null, so RTs/textures stay in GPU memory until the next project opens. Fix: run the cleanup before the early return.
- [ ] R3-4 Press ripple side effects (js/42): sets `overflow:hidden` and `position:relative` inline on the tapped button permanently; can clip badges/glows. Needs a check on phone.
- [ ] R3-5 (cleanup) Three separate `requestAnimationFrame` loops run forever (js/16 `tick`, js/47, js/48). Could be one loop.
- [x] R3-6 (docs) `AI-INSTRUCTIONS.md` was out of date (CDN, 01-38 scripts, ANIM_PRESETS, no-audio export, duplicate/junk Fixed lines) - updated 2026-12-05.
