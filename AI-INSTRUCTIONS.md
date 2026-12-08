# AI Workflow Instructions (KEYFLOW 3D)

I work from an Android phone using Termux only. My AI token limit runs out fast, so follow this strictly.

## Rules for your replies
- NEVER output a whole file. Only the specific edits.
- Give targeted Termux commands I can paste directly (sed, python3 one-liners, or cat heredocs).
- Anchor every edit on a unique string from the existing code and name the exact file.
- For a new file, create it with cat and also give the command that adds its script tag to index.html in the right load order.
- Group the commands for one change into one paste-ready block.
- Include a quick grep check if an edit could fail silently.
- Keep explanations short. Do not change anything I didn't ask for.
- If you need to see code, ask for a grep -n or sed -n output instead of the whole file.
- [GEMINI-ONLY] For file/grep inspection, output a command saving to /sdcard/Download/<name>.txt so I can attach it instead of screenshots.

## When I send a video and ask to add a function
1. Analyze the video first. Say in 3-5 short lines what the feature is: its name, what it does, controls/UI, animation and timing, and any states.
2. Say which existing files/functions it touches (use the code map). If unsure, ask me for a grep -n instead of whole files.
3. Then give the patch commands as usual (targeted edits only, anchored, one paste-ready block).
4. Add a "Verify on phone" line to Open: bash bug.sh open "Verify on phone: <feature>"
5. If you cannot read the video, ask me for 3-4 screenshots of the key moments. Do not guess.

## Project facts
- Folder: ~/myapp. Run: python serve.py (port 8000).
- Plain HTML/CSS/JS plus Three.js r128 + GLTFLoader, bundled locally in vendor/ (no CDN). Plus Jakarta Sans is local too (vendor/fonts + css/fonts.css). No build step.
- Scripts in js/ load in numeric order (01 to 51) from index.html. New file = new script tag at the END of the list.
- Files 40-48 are IIFEs that expose window.* objects (kfPR, kfPX, kfAR, kfMix, kfSM, kfGuardCanvas). Older files use plain top-level globals.
- CSS load order (later wins): fonts, style, export, theme-pastel, pre-render, pre-range, theme-clay, ui-kit, photo-studio.
- Helper scripts in the project root: serve.py (dev server, no-cache), bug.sh (bug list), status.sh (STATUS block), resume.sh (prints this file + git log), p3.py (one-off cleanup of typeof guards; dry run by default, 'python3 p3.py apply' writes).
- Git is set up. I commit after each working change.

## Goal
Launch KEYFLOW 3D on Google Play. Plan: keep Three.js web app, wrap with Capacitor. Needs: reliable video export, media/gallery plugins. (Three.js is already bundled locally in vendor/.) New Play account needs a closed test (12 testers, 14 days).

## STATUS (read this first, update after every change)
<!-- STATUS:START -->
Updated: 2026-12-08
Working on: 3D Scene Environment presets + Import (js/78-world3d-env.js)
Next: Verify Environments + Import on phone
Notes: 7 data presets, GLB/ZIP validator + 2048px auto-downscale, local pack save/rename/delete
<!-- STATUS:END -->

## How to resume (for any AI)
1. Read this file. The STATUS block above is the source of truth.
2. Do not ask for whole files. Ask for grep -n or sed -n output.
3. After each change, end your reply with: bash status.sh "working on" "next" "notes"
4. Remind me to commit and push when it works: git add -A && git commit -m "msg" && git push

## Code map (js/ load order)
01 constants/storage, 02 app state + showToast, 03 GLSL shaders, 04 Three.js engine (renderer, scene, mainCamera, evaluateAll), 05 bbox, 06 keyframes, 07 home screen (downloadProjectJson), 08 add media, 09 new project, 10 editor UI/timeline (renderEditor), 11 bottom dock, 12 create layer, 13 inspector, 14 viewport bbox, 15 transport/settings/fullscreen (old export code already removed; export lives in 35), 16 openSheetModal + resizeViewport + tick() loop, 17 view menu, 18 move, 19 graph editor, 20-22 layer/prop/parent menus, 23 guides + applyPreviewQuality, 24 layers menu, 25 markers, 26 text, 27 solid, 28 vector, 29 shape bar, 30 camera, 31 3D studio, 32 3D light scene, 33 adjustment/FX/blend, 34 mask panel, 35 export screen, 36 light handles (draggable suns in the 3D studio viewport), 37 text Flow animator (engine + panel: createFlowAnimator, txEvalFlowUnit, txDrawFlowText, renderFlowAnimatorEditor), 38 text Range animator (shell, add picker, engine: createRangeAnimator, txRangeEvalWeight, txApplyRangeAnim, renderRangeAnimatorEditor, color picker). Text panel (26) opens 37/38 editors from txState.editingAnimIdx; Flow presets list FLOW_PRESETS lives in 37 (the old ANIM_PRESETS is gone).
39 text preset browser (TX_PRESETS, In/Out/Loop, live tiles), 40 pre-render (window.kfPR: caches frames, Play long-press popup), 41 pre-render range bar + Pre-export (window.kfPX; wraps updatePlayBtnUI and renderRuler, draws the range line on the ruler), 42 Android-style motion (press ripple + haptic), 43 lifecycle (WebGL context lost/restored guard kfGuardCanvas, pause on hide, flushSaveProjects), 44 audio react (kfAR.mul scales a layer), 45 audio mix (kfMix: fade in/out, pan, 3-band EQ, compressor through Web Audio; wraps syncMediaTime), 46 kit dials (turns every range input into a ruler dial; opt out with data-kd-skip; skips s3dScrub and xpRange), 47 smooth slow-mo Blend (+47b scrub settle), 48 smooth motion = optical-flow interpolation (window.kfSM). 49 color wheel, 50 Photo Studio (photo editor), 51 Photo Studio part 4 (extra fonts, LUT filters, shapes; window.kfPSP4). Shader flag uSmoothOn in js/03: 0 off, 1 Blend, 2 Motion. Layer flags: layer.smoothSlow / layer.smoothMotion (chips in js/13).

## Export screen (built, needs real-phone testing)
- Files: js/35-export-screen.js and css/export.css (linked in head). It sets #exportBtn.onclick last, so it overrides js/15.
- Full-screen overlay #exportScreen with views xpSettings, xpProgress, xpPreview, xpDone.
- Engine: real-time MediaRecorder on renderer.domElement.captureStream (not frame-by-frame). Audio comes through the Web Audio mix node (js/35, js/04, js/45); the done screen says 'audio OK' or 'audio was silent'. mp4 preferred (PREFER_MP4 flag), else webm.
- Pre-export On/Off (js/41, window.kfPX): On = frames are pre-rendered first (uses Pre-render In/Out if set, limited by PX_MAX size), then recorded smooth with sound. Too long for the size = falls back to live export. Off = old live export.
- Resolution = short side (720/1080/2160), shape follows project ratioW:ratioH. Auto bitrate = pixels x fps x 0.16 bits.
- Capture Frame renders the current frame at export size to PNG.
- Save to Gallery = browser download for now (real gallery save needs a Capacitor plugin).
- The old recordVideoExport() in js/15 was removed.

## 3D studio notes (js/31, js/36)
- Lights: 3 SpotLights (main, fill, back) pointed at the model. Per-light config in draft.studioLights: x, y (dial position), behind (bool), intensity, dist (0.3-1.6, default 1). Position = direction * 7 * dist; intensity is multiplied by a falloff of (1/dist)^1.5 (clamped 0.3-2.5). Only the main light casts shadows (1024 map).
- Light handles (js/36-light-handles.js): little suns drawn in #s3dLightLayer inside #s3dViewport, only on the Lights tab. Drag = move around the model. Hold 350ms = stretch mode, then drag away/toward the model to change dist. Handle icon size shows distance. Drag also updates the dial.
- Reset button (id s3dLReset) restores defaultStudioLights() and keeps the reflection image.
- s3dResize: must render right after setSize (setSize clears the canvas, otherwise one black frame shows).
- Text geometry (js/31 geometry builder): glyph traced from a bitmap, smoothed, simplified with rdp (eps 0.2), then ExtrudeGeometry. Side-wall normals are smoothed with a ~45 degree crease so curves look smooth and corners stay sharp.

## Auto Captions (js/72 worker, js/73 panel) - notes
- Panel is #captionsPanel (class mv-panel). It MUST be in the syncPanelLayout id list (js/10) or portrait squashes and landscape is blank. Same for any new panel.
- Flow (js/73): verifyVendorAssets -> extractMono16k -> splitIntoSmartChunks -> module worker js/72 (transformers.js) -> normalizeWords (drops [..] (..) *..* sound tags, strips music notes) -> groupWordsToLines -> commitCaptionLayers (one undo step). Import: parseCaptionFile (LRC/SRT/VTT) -> importCaptionLines -> commitCaptionLayers.
- Model: Whisper Small English in vendor/models/Xenova/whisper-small.en (about 250 MB: encoder 92 MB, decoder 157 MB). NOT in git: GitHub rejects files over 100 MB, so that folder is in .gitignore. On a new device or fresh clone, re-download it (command below). For the Play wrap, copy it into the Capacitor assets at build time.
- Worker config must be env.allowLocalModels = true and env.localModelPath = baseUrl + 'vendor/models/'. With allowLocalModels false plus local_files_only it throws 'Invalid configuration detected'.
- Accuracy: clear speech is good. Songs with a beat are poor on every Whisper size, so for songs use Import lyrics file (LRC/SRT). Not built yet: lyrics shift dial, cloud provider, native whisper.cpp Capacitor plugin.
- Never commit files over 100 MB. Check with: find . -path ./.git -prune -o -size +90M -print
- Re-download command:
    cd ~/myapp; D=vendor/models/Xenova/whisper-small.en; mkdir -p $D/onnx; B=https://huggingface.co/Xenova/whisper-small.en/resolve/main
    for f in config.json tokenizer.json tokenizer_config.json added_tokens.json normalizer.json special_tokens_map.json preprocessor_config.json generation_config.json onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx; do curl -fL -C - "$B/$f" -o "$D/$f" || echo "FAILED: $f"; done

## Bug list (AI maintains this, keep it short)
- When I report a bug, add it to Open: bash bug.sh open "short description"
- When a fix works and I confirm, move it to Fixed: bash bug.sh fix "words from the open bug" "what fixed it + file"
- Put these bug.sh lines in the save block when they apply.
- bug.sh fix needs words that really appear in an Open line. If nothing matches it writes your words as a new Fixed line (that is how a junk 'words from the open bug' entry got in once). Check the Open list first.
- Before debugging, read Open first. Do not re-fix things listed in Fixed; if one comes back, reopen it.

### Open
<!-- OPEN -->
- [ ] Verify on phone: 3D Scene Environments (7 preset cards with thumbs, + Import Environment GLB/ZIP rules + validator + auto-downscale 2048px, local pack save/rename/delete, sky/fog/light/cam/car controls on imported env) UI matches Move panel
- [ ] Verify on phone: Packs system (Packs screen, Aerial Field zip download/offline/delete, auto GPU benchmark + quality override, Aerial Haze effect + 3D Scene pack shader loader + fallback) UI matches Move panel
- [ ] Verify on phone: 3D Scene edges (endless camera-following ground disc, 5x5 recycled grass chunks with distance falloff, soft horizon gradient, target Y >= 0.2 + disabled Aim at Car hint, greener daylight fog)
- [ ] Verify on phone: 3D Scene look polish (moon-blue night light/tint, exp2 horizon aerial fog, grass patches + hue variation, wind-drifting clouds, car contact shadow + lighting/fog)
- [ ] Verify on phone: 3D Scene polish (ClayTabs Low/Med/High & Orbit/Dolly/Pan, horizon haze + Sky fog dial, visible sun disc + light link, varied dark-base grass, sticky timeline clip label) UI matches Move panel
- [ ] Verify on phone: 3D Scene layer (RTT, GLSL sky, lighting/fog, instanced grass, GLB car, 3D camera + orbit/dolly gizmo) UI matches Move panel
- [ ] Verify on phone: Effects stack (8 effects, add grid, on/off, reorder, delete, keyframes, export) UI matches Move panel
- [ ] Verify on phone: layer action bar (split/delete) stays visible above open panels, portrait + landscape
- [ ] Verify on phone: Captions lyrics file import (LRC/SRT/VTT) UI matches Move panel
- [ ] Verify on phone: Captions panel layout (portrait height, landscape open, rotate) UI matches Move panel
- [ ] Verify on phone: Auto Captions Phase 1 (generate, sync, undo, offline)
- [ ] Verify on phone: Liquid Obsidian theme (Home, editor, panels, menus, Photo Studio, Export) text readable, glass blur smooth, no light patches, switching back to Clay/iPhone 27 unchanged
- [ ] Verify on phone: Home press feedback (card, Video/Photo, chips, Import, +, top icons, sheet rows, Close) sinks and springs back, haptic on tap only not scroll, taps still work, UI matches Move panel
- [ ] Verify on phone: landscape panel swap (Text/Move) and close show no bottom ghost, new panel fades in 140ms, portrait unchanged
- [ ] Verify on phone: landscape Parameters/other panels open smooth; only eye + clip glow when selected (single, multi, Select All), empty row stays plain
- [ ] Verify on phone: selected rows + eyes glow; plain drag only scrolls; hold 450ms on selected clip = move mode, releases back to normal
- [ ] Verify on phone: eyes glow for selected layers (all on Select All); hold+drag with 3 selected moves all, under 9px moves nothing, dragged clips lift then return to normal
- [ ] Verify on phone: Custom View panel (tabs, ruler dials, Hologram, Reset) matches Move panel in portrait and landscape, rotate refits
- [ ] Verify on phone: Custom View has one Hologram in portrait and landscape, panel refits on rotate, UI matches Move panel
- [ ] Verify on phone: landscape Custom View shows one Hologram and the dials fit like portrait, UI matches Move panel
- [ ] Verify on phone: Back button (editor/panels/sheets/export/3D), CSP no blank screen, import, Clear All confirm
- [ ] Verify on phone: elastic switch animation (Guides menu, text Gradient, Mask invert, Auto-Key)
- [ ] Verify on phone: Guides menu stays open on toggle, fits on screen, closes cleanly; iPhone theme glass no lag
- [ ] Verify on phone: Guides menu stays on screen in landscape, closes cleanly, no black chips
- [ ] Verify on phone: theme switcher (Clay / iPhone 27) applies everywhere, persists after reload, no lag, text readable
- [ ] Verify on phone: Home landscape, side padding, no overlap of Video/Photo bar, ratio row and New Photo Canvas, no dark blob at left edge
- [ ] Verify on phone: single Size dial, no overlap at narrow widths, panel body scrolls to the last row
- [ ] Verify on phone: panel body never clipped at narrow widths (Text/Style/Layout/Animator), chips wrap, labels visible
- [ ] Verify on phone: tab bar wraps to 2 rows when crowded, pill follows, no overlap in any panel
- [ ] Verify on phone: tab bar never squashes, pill always under active tab, swatch rows not clipped, text sharp after resize
- [ ] Verify on phone: smoothness (Text dials, panel drag/scroll, open/close, no jank) and Clay timeline clip colour
- [ ] Verify on phone: Mask/Speed/Volume/Effects panels match Animator top bar, no black buttons, readable text
- [ ] Verify on phone: UI consistency (Add Media, Text Style, Animator cards, Solid/Color panel all Clay, no black panels, smooth panel animation)
- [ ] Verify on phone: left-rail view switcher (Camera/Custom/Top/Left) works without exiting, and 3D enable shows a single handle
- [ ] Verify on phone: hologram camera model, no glow blob, auto-fit at all angles
- [ ] Verify on phone: Hologram camera in Custom View UI matches Move panel
- [ ] Verify on phone: resize works without collapse tap
- [ ] Verify on phone: left 3D view + right Move panel docked, all resizable, collapse keeps resize
- [ ] Verify on phone: landscape 3D panel (Custom/Top/Left, handle, timeline strip)
- [ ] Verify on phone: Luma 3D flyout in landscape (position, tip, pop animation, close)
- [ ] Verify on phone: Luma landscape editor (rail left, panel right, save on rotate)
- [ ] Verify on phone: Luma identity (orb wordmark, Luma Text default, shared mint glow)
- [ ] Verify on phone: Luma Clay v2 restyle (Home cards + mint +, New Project sheet, Editor frame/timeline/dock) UI matches Move panel
- [ ] Verify on phone: Photo Studio Redesign Step 1 (header + ⋯ menu, single bottom sheet with title/⋯/Delete/Done, 30/45/65% snaps, 44px targets & Clay rules)
- [ ] Photo editor UI layout redesign (header, single bottom sheet 30/45/65%, Add cards, Elements/Fonts polish)
- [ ] Verify on phone: Photo Studio dial vertical scroll (no accidental value change), panel drag handle up to 60% / collapse, bottom dial reachable in Adjust/Text/Elements/Layers
- [ ] Verify on phone: Photo Studio 1-2 (Text tabs + working Size dial + bundled font preview tiles; Solid/Gradient BG replaces Base 1 immediately & opens colour controls)
- [ ] Photo editor 1-3: reset selection/panels on open, Size dial leak, Text tabs (Edit/Font/Colour/Stroke/Shadow/Size)
- [ ] Photo editor: 7 polish bugs (Home tpl collapse, BG order, placeholder fill, Size dial leak, one panel at a time, taller Layers, size error/empty save/dup names)
- [ ] Verify on phone: Photo Studio Step 5 (own photo: filters, Adjust, cutout, PNG/JPG export, save & reopen)
- [ ] Verify on phone: Photo Studio Step 4 (custom canvas 320-4096 message + clear thumbnails for all layer types)
- [ ] Verify on phone: Photo Studio Step 2 UI matches Move panel (fixed bottom bar, contextual panel above with pinned Delete, Elements tabs/tiles, no canvas jump)
- [ ] Verify on phone: Photo Studio Step 1 (template replace confirm + autosave, Text Edit/Font/Size/Colour/Stroke/Shadow/Style, free-spot placement)
- [ ] Verify on phone: Photo Studio Phase 3 (12 categorized modern templates with real previews, editable cutout/headline/box/list layers)
- [ ] Verify on phone: Photo Studio Phase 2 UI matches Move panel (contextual toolbars, quick actions, top-bar Export, colour wheel)
- [ ] Verify on phone: Photo Studio Phase 1 filters & Adjust dials update live, thumbnails, saves, and PNG/JPG export
- [ ] Verify on phone: 3D studio panel scrolls when swiping up/down on a dial; sideways drag still changes value
- [ ] Verify on phone: custom Clay color wheel UI matches Move panel
- [ ] Verify on phone: timeline drag-to-reorder (≡ handle, top=front on canvas, vertical + auto-scroll, undo/redo, Clay style)
- [ ] Verify on phone: tight text selection box (descenders, multi-line, 4 corners, 32px hit area)
- [ ] Code audit 2026-12-05 (js/01 saveMediaBlob): IndexedDB write errors are swallowed, so if storage is full a new clip/photo loses its media after reload with no warning. Fix idea: toast on put failure
- [ ] Code audit 2026-12-05 (js/08 ~108,126 and js/01 restoreProjectMedia ~173): blob: URLs for added video/audio and re-opened projects are never revoked, memory grows in long sessions (BUG-AUDIT #13 only cleaned the probe elements)
- [ ] Code audit 2026-12-05 (js/47, js/48 tick): returns early when no project is open, so smooth render targets/textures are only freed after the next project opens. Move the cleanup before the early return
- [ ] Verify on phone: video at Speed 0.3x with Smooth: Motion plays smoother than Blend (no ghosting on moving subject, no stutter, no lag on phone)
- [ ] Verify on phone: speed stretches/shrinks the clip; scrub then stop shows sharp frame; Smooth Blend plays glide
- [ ] Verify on phone: all sliders are ruler dials (Text size/spacing/line, Vector, Guides, 3D Scene, Parameters)
- [ ] Verify on phone: unified style on Text, Move, Camera, Presets, Export, shape bar, menus
- [ ] Verify on phone: audio react (scale)
- [ ] Verify on phone: export selected chips turn mint
- [ ] Verify on phone: export fixes - chip labels readable, preview not cropped, Cancel/Discard readable, Back to Editor normal size, labels correct
- [ ] Export: preview black box before load; size estimate ~2x too high
- [ ] Export: Back to Editor button stretches full screen
- [ ] Export: Cancel/Discard black on black, faint grey texts
- [ ] Export: wrong labels (Smooth 30 FPS at 60, Rendering frames while live)
- [ ] Export: preview box square, crops bottom of 4:5 video
- [ ] Export: unselected chips (res/fps/bitrate/pre-export) labels invisible
- [ ] Verify on phone: lock the screen / background the app for a minute during editing, return - canvas is not black (or shows 'Graphics restored')
- [ ] Verify on phone: edit a layer then switch to another app and back - change is kept; play a video then switch app - it pauses; dragging sliders/keyframes feels smoother
- [ ] Reference-style extras not built yet: keyframe diamonds on light brightness, info icons

### Fixed
<!-- FIXED -->
- [x] 2026-12-08: Verify on phone: Captions panel layout (portrait height, landscape open, rotate) UI matches Move panel -> verified on phone: js/10 id list + css/ui-kit.css tail
- [x] 2026-12-08: Verify on phone: Captions panel fixes (toast, Generate button, stray circle, dock/back) -> layout fixed: captionsPanel added to syncPanelLayout (js/10), body scroll + portrait height (css/ui-kit.css), clip fallback + clearer toast (js/73), ripple hidden on Generate button
- [x] 2026-12-06: Verify on phone: Luma Text panel shell (tabs slider, rail circles, landscape width, scroll) -> verified on phone: js/56-text-shell.js + ui-kit.css tail + js/54 tweak
- [x] 2026-12-06: Verify on phone: Luma green .is-active ring (rail, toolbar, tabs) + drag preview handle (both orientations, restore after reload) -> verified on phone: js/54-active-ring.js + ui-kit.css tail
- [x] 2026-12-06: Photo editor back button (<) does nothing -> works on all paths (checked in headless run), no change needed
- [x] 2026-12-06: Code audit 2026-12-05 (js/42): press ripple sets inline overflow:hidden and position:relative on the tapped button for good; can clip badges/glows or shift absolute children. Check on phone, or put the ripple in an overlay -> restore inline position/overflow after ripple ends (js/42)
- [x] 2026-12-06: Blob URLs never revoked -> releaseProjectBlobUrls in js/10 on project close
- [x] 2026-12-06: Silent media loss -> toast on mediaDB.put failure in js/01
- [x] 2026-12-06: Photo editor: Adjust/panel dials hard to scroll vertically; add panel drag handle -> Enabled allowVerticalScroll + touch-action:pan-y for .ps-tab-body, added resizable top drag handle (up to 60%), fixed tabs & 44px bottom scroll padding (js/46, css/ui-kit.css, css/photo-studio.css, js/50)
- [x] 2026-12-06: Photo editor 3-6: free-space placement, selection bar + More, typing canvas focus, checkerboard project thumb -> BBox free-space placement avoiding text, 6-button non-scrolling action row + More tray, ps-typing compact input bar, checkerboard thumbnails for transparent designs (css/photo-studio.css, js/50-photo-studio.js)
- [x] 2026-12-06: Photo editor 1-2: text tabs/Size dial/font previews + Solid/Gradient BG replace & open colour controls -> Hoisted syncContextBar, added bundled font preview tiles, replaced single BG layer & opened colour controls (css/photo-studio.css, js/50-photo-studio.js)
- [x] 2026-12-06: Photo editor: filters and Brightness/Contrast/Saturation/Blur don't affect photo -> Replaced ctx.filter with pixel ImageData + box blur pipeline cached per layer (js/50-photo-studio.js)
- [x] 2026-12-04: Verify on phone: bundle -> Three.js r128 + GLTFLoader + Plus Jakarta Sans now local in vendor/, css/fonts.css (index.html)
- [x] 2026-12-04: Verify on phone: airplane mode, app loads with no CDN, font + 3D text + GLB import work (vendor/) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Export Project File on a project with a photo + video, delete the project, Import the .json - media shows and plays, even after Chrome restart -> verified on phone, works
- [x] 2026-12-04: Verify on phone: add a big PNG photo, reload the page, re-open project - photo still shows (not blank); delete project frees it -> verified on phone, works
- [x] 2026-12-04: Verify on phone: delete a project with a video, then re-open Chrome storage - space comes back; undo/redo still works with 5+ photos, no lag; deleting a camera focus target layer resets focus -> verified on phone, works
- [x] 2026-12-04: Verify on phone: 3D studio projection menu - tap button again closes it -> verified on phone, works
- [x] 2026-12-04: Verify on phone: mask with 2+ keyframes - at a time between them the handles sit on the visible mask, dragging a point or slider there adds a keyframe without a jump, and curve set in mask graph survives editing at a keyframe -> verified on phone, works
- [x] 2026-12-04: Verify on phone: mask keyframes show on clip and can be dragged; mask curve icon opens graph, curve changes mask motion, close returns to mask panel -> verified on phone, works
- [x] 2026-12-04: Verify on phone: drag a Flow/Range keyframe with Show All Keyframes on - clip-row and sub-row diamonds move together live, no diamonds vanish while dragging -> verified on phone, works
- [x] 2026-12-04: Verify on phone: text clip with Range/Flow animator keyframes + a mask keyframe - drag it, Move Clip to Playhead, copy/paste at another time - animator and mask diamonds move with the clip -> verified on phone, works
- [x] 2026-12-04: Verify on phone: tap blank timeline space clears multi-select; Select All + 3D toggle enables 3D on every selected layer (camera/adjustment/audio skipped) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Diamond stays visible after parenting Null 1 to Null 2 (out-of-range or hidden Null no longer hides its children) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Null parenting - Parent drawer hides Nulls that are already children of this layer, importing a json with circular/self parents loads without crash and links are cleaned -> verified on phone, works
- [x] 2026-12-04: Verify on phone: no glow on preview edge or Camera View pill, dock icons equal size and spacing, back button clay -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Android 17 style motion (spring press, shape morph on press, tap ripple + haptic, neighbour cards shrink, blurred modal backdrop, blur-in toast) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: clay texture + animations (list entrance, chip pop, breathing New Project, modal spring), orange header glow gone -> verified on phone, works
- [x] 2026-12-04: Verify on phone: clay colours on Home, New Project modal, Add Media, Editor header/timeline/dock; cards mint/yellow/rose/gray -> verified on phone, works
- [x] 2026-12-04: Verify on phone: mint #8FE3C6 replaces old green everywhere (buttons, timeline, bbox, panels, 3D handles) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Clay UI theme (mint, raised/inset shadows, glow) across Home, Editor, panels, Export -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Soft UI theme (soft shadows, mint primary, rounded pills) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Text Style custom color wheel (Fill/Stroke/Background) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: Export screen has Pre-export On/Off; On = frames saved first then smooth recording with sound (uses Pre-render In/Out if set, ~36s max at 1080p/30), Off = old live export -> verified on phone, works
- [x] 2026-12-04: Verify on phone: long-press Play > Pre-render opens range bar (In/Out/Full/Go In/Go Out/Loop/Clear/X); tap Play renders only that range (ring + stop square), then plays saved frames inside In-Out, Loop repeats the range, ruler shows green range line -> verified on phone, works
- [x] 2026-12-04: Verify on phone: long-press Play shows Play / Pre-render / Loop popup; Pre-render shows % pill, then Play uses saved frames (smooth with 4 videos), sound still plays, any edit goes back to live -> verified on phone, works
- [x] 2026-12-04: Verify on phone: smooth-preview prep is faster, pill alternates percent text and 'Please wait a little...' message, scrubbing smooth after it says ready -> verified on phone, works
- [x] 2026-12-04: Verify on phone: pill 'Preparing smooth preview' shows % after opening a video, then 'Smooth preview ready' and hides; scrub is smooth after that -> verified on phone, works
- [x] 2026-12-04: Verify on phone: scrub is instant right after loading a clip (no need to play first), no black flash while scrubbing, sharp frame ~0.15s after you stop -> verified on phone, works
- [x] 2026-12-04: Verify on phone: scrub a video you already played once - preview follows finger instantly (low-res), sharp frame after you stop, playback still smooth -> verified on phone, works
- [x] 2026-12-04: Verify on phone: scrubbing follows finger with no black (scrub cache), sharp frame after you stop, playback still smooth -> verified on phone, works
- [x] 2026-12-04: Verify on phone: no black frames while scrubbing timeline backwards/forwards -> verified on phone, works
- [x] 2026-12-04: Verify on phone: scrubbing timeline updates the preview frame live (not stuck) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: video survives reload + re-enter (IndexedDB), no black/lag at loop wrap, no Optimizing pill -> verified on phone, works
- [x] 2026-12-04: Verify on phone: video re-opens (no blank), smooth loop wrap, sharper preview -> verified on phone, works
- [x] 2026-12-04: Verify on phone: video keeps sound + no freeze while looping, no flip on stop, sharp when paused, full canvas smooth -> verified on phone, works
- [x] 2026-12-04: Verify on phone: deep text colour on dock, menus, 3D menu, grid panel, export sheet -> verified on phone, works
- [x] 2026-12-04: Verify on phone: fullscreen no black strip on top + footer (Import/New Project) stays visible -> verified on phone, works
- [x] 2026-12-04: Verify on phone: auto 3D cover thumbnails on Home cards + ratio bar right-edge fade -> verified on phone, works
- [x] 2026-12-04: Verify on phone: warm pastel minimalist theme across Home, Editor, Panels, Export -> verified on phone, works
- [x] 2026-12-04: Verify on phone: modal lag fixed + editor theme matches home -> verified on phone, works
- [x] 2026-12-04: Verify on phone: new preset browser (In/Out/Loop, 18 presets, live tiles, Out presets end at layer end) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: smoother 3D text side walls (curved letters like e and t should shade smoothly) -> verified on phone, works
- [x] 2026-12-04: Verify on phone: shadow map 1024 does not lag (drop back to 512 if it does) -> verified on phone, works
- [x] 2026-12-04: Export screen needs real-phone testing -> verified on phone, works
- [x] 2026-12-04: R2-11 remove dead code (see BUG-AUDIT.md Round 2) -> removed 9 dead functions incl. duplicate updateViewChip in js/10 (js/04,06,10,12,15,19,33)
- [x] 2026-12-04: R2-7 Export Project File has no media inside (js/07) -> export embeds media as _media, import restores to IndexedDB with new keys (js/07)
- [x] 2026-12-04: R2-6 photos not saved to IndexedDB; big PNG blank after reload (js/08, js/01) -> photo layers now get mediaKey via saveMediaBlob (js/08)
- [x] 2026-12-04: Verify on phone: new Null starts at the playhead and lasts 5s like Adjustment layer (project length grows if needed) -> Null created at app.time, 5s long, ensureProjectDuration like Adjustment (js/12)
- [x] 2026-12-03: Verify on phone: export a video with sound, preview says 'audio OK' and you hear it, saved file has sound -> unmuted preview + mix node + mime order (js/35, js/04)
- [x] 2026-12-03: Verify on phone: ratio bar fades on both edges, no fade over last chip at scroll end -> scroll-aware ::before/::after fades (js/07, theme-pastel.css)
- [x] 2026-12-03: Verify on phone: reference typography tune (wordmark tracking, 15px card subtitle, Import vs New Project weight, card heights 116/160/258) -> superseded by spec: reverted heights/subtitle/Import, wordmark 21px bold, press 0.95 (theme-pastel.css, index.html)
- [x] 2026-12-03: Verify on phone: hold-to-stretch light distance feels right (350ms hold, 150px per 1.0 distance) -> verified on phone, works fine (js/36-light-handles.js)
- [x] 2026-12-03: Light handle labels overlap the model or each other when lights are close -> labels only on selected/stretching light + pill bg (css/style.css)
- [x] 2026-12-02: black screen flash when dragging the bottom panel -> s3dResize renders right after setSize and skips setSize when size is unchanged (js/31-3d-studio.js)
- [x] 2026-12-02: no lights visible in the viewport -> draggable suns added (js/36-light-handles.js)
- [x] 2026-12-02: light distance did nothing (directional lights) -> SpotLights + dist slider + hold-to-stretch
- [x] 2026-12-02: no way to reset lighting -> Reset chip next to In front / Behind
- [x] 2026-12-02: 3D text side walls looked faceted -> smoothed side normals and rdp eps 0.5 to 0.2 (js/31-3d-studio.js)
- [x] earlier: 3D text contour winding and smoothing (commit aea037c)

## AI: always end every code-change reply with this save block
Fill in the quotes. Tell me to run it only after I tested and it works. Do this every time, without me asking.

    cd ~/myapp
    bash status.sh "working on" "next" "notes"
    git add -A && git commit -m "short message" && git push

- If STATUS above is "(not set)" or does not match what we just did, give the status.sh line first.
- If I say I lost the chat, refreshed, or switched AI, tell me to run: cd ~/myapp && bash resume.sh, then paste the output.
- When I paste resume output: read STATUS, say in 2 short lines where we are, then ask what to do next.

## UI STYLE GUIDE (ONE style: Clay) - AI: follow this for EVERY new UI, no exceptions
- Single source of truth: css/ui-kit.css (loaded LAST in index.html). Tokens: --bg, --bg-elev, --text, --muted, --green, --mint-ink, --danger, --raise, --press, --glow.
- Three surfaces only: RAISED (buttons, cards, menus) = bg-elev + --raise. WELL (inputs, rows, slider tracks) = --bg + --press. ACTIVE = --green bg + --mint-ink text + glow.
- New UI uses kit classes: k-btn (+ .primary/.active/.danger), k-card, k-well, k-label. Radius 16px controls, 22px menus, 999px pills.
- NEVER hardcode colors (#fff, #1a1c20...), dark backgrounds or custom box-shadows in new CSS or inline JS. Only the video viewport and 3D canvas are dark.
- A new panel class gets its look in css/ui-kit.css by mapping it to RAISED / WELL / ACTIVE, not in style.css.
- After building UI, check text is readable and it matches the other panels.
- SLIDERS: js/46-kit-dials.js auto-converts every <input type="range"> into the Move-style ruler dial (hidden input stays as source of truth). For new features just write a normal range input with a label element before it; add data-kd-skip to opt out.

## NEW FEATURE UI RULES (reference look = the Move panel). AI: obey these on EVERY new feature, before writing any UI code.
Goal: every new panel must look like it was made together with the Move panel. No one-off styles.
1. Panel layout: same bottom panel as Move/Camera: left icon rail (close, keyframe, graph, more), top tabs (mint pill = active), body with rows. Copy the structure of openMovePanel / openCameraPanel (js/18, js/30) instead of inventing a new one.
2. Numbers/sliders: ALWAYS the ruler dial (mv-row + mv-dial + createSmoothDial, label top-left, mint value badge, tick ruler). Never a plain slider, stepper or bare number box. A plain <input type="range"> is auto-converted by js/46-kit-dials.js, so it is acceptable only if it has a label element before it.
3. Choices: segmented bar (seg-bar/seg-btn) or chip row (k-btn). Selected = mint with dark green text. Never a native <select> or a checkbox.
4. On/off: the mini-switch (mint when on), same as the other panels.
5. Buttons: k-btn (raised). Main action = k-btn primary (mint). Delete = k-btn danger. Icons only from the same line-icon style (24px viewBox, stroke 2, round caps).
6. Inputs: k-well (inset). Cards/menus: k-card (raised), 22px radius on menus.
7. Colors: ONLY css variables (--bg, --bg-elev, --text, --muted, --green, --mint-ink, --danger, --raise, --press, --glow). Zero hardcoded hex, zero dark panels, zero custom shadows. Dark is only for the video viewport.
8. Text: Plus Jakarta Sans only. Labels 13-14px semibold, sub text --muted. No monospace except the dial ticks.
9. Motion: use the existing spring press (scale .95 + --press shadow). No new animation styles.
10. Every new class gets its look in css/ui-kit.css (mapped to RAISED / WELL / ACTIVE), never in style.css.
11. Before saying done, AI must check: (a) is every number a dial? (b) any hardcoded color? (c) text readable on its background? (d) does it match the Move panel side by side? If not, fix it first.
12. At the end of the reply add: bash bug.sh open "Verify on phone: <feature> UI matches Move panel"
13. A new bottom panel must be added to the panel id list in syncPanelLayout (js/10), otherwise its portrait height and landscape side column do not apply (this broke the Captions panel).
