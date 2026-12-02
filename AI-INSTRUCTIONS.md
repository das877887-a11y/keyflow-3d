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

## Project facts
- Folder: ~/myapp. Run: python serve.py (port 8000).
- Plain HTML/CSS/JS plus Three.js r128 from CDN. No build step.
- Scripts in js/ load in numeric order (01 to 35) from index.html.
- Git is set up. I commit after each working change.

## Goal
Launch KEYFLOW 3D on Google Play. Plan: keep Three.js web app, wrap with Capacitor. Needs: Three.js bundled locally (no CDN), reliable video export, media/gallery plugins. New Play account needs a closed test (12 testers, 14 days).

## STATUS (read this first, update after every change)
<!-- STATUS:START -->
Updated: 2026-12-02
Working on: 3D studio: pinch zoom, draggable panel, view menu, smoother text
Next: Pick next: keyframe diamonds, info icons, text edit bar, or Capacitor wrapper
Notes: tone mapping exposure 0.9, x-ray translucent
<!-- STATUS:END -->

## How to resume (for any AI)
1. Read this file. The STATUS block above is the source of truth.
2. Do not ask for whole files. Ask for grep -n or sed -n output.
3. After each change, end your reply with: bash status.sh "working on" "next" "notes"
4. Remind me to commit when it works: git add -A && git commit -m "msg"

## Code map (js/ load order)
01 constants/storage, 02 app state + showToast, 03 GLSL shaders, 04 Three.js engine (renderer, scene, mainCamera, evaluateAll), 05 bbox, 06 keyframes, 07 home screen (downloadProjectJson), 08 add media, 09 new project, 10 editor UI/timeline (renderEditor), 11 bottom dock, 12 create layer, 13 inspector, 14 viewport bbox, 15 transport/settings/OLD export, 16 openSheetModal + resizeViewport + tick() loop, 17 view menu, 18 move, 19 graph editor, 20-22 layer/prop/parent menus, 23 guides + applyPreviewQuality, 24 layers menu, 25 markers, 26 text, 27 solid, 28 vector, 29 shape bar, 30 camera, 31 3D studio, 32 3D light scene, 33 adjustment/FX/blend, 34 mask panel, 35 export screen.

## Export screen (built, needs real-phone testing)
- Files: js/35-export-screen.js and css/export.css (linked in head). It sets #exportBtn.onclick last, so it overrides js/15.
- Full-screen overlay #exportScreen with views xpSettings, xpProgress, xpPreview, xpDone.
- Engine: real-time MediaRecorder on renderer.domElement.captureStream (not frame-by-frame, no audio). mp4 preferred (PREFER_MP4 flag), else webm.
- Resolution = short side (720/1080/2160), shape follows project ratioW:ratioH. Auto bitrate = pixels x fps x 0.16 bits.
- Capture Frame renders the current frame at export size to PNG.
- Save to Gallery = browser download for now (real gallery save needs a Capacitor plugin).
- recordVideoExport() in js/15 is now unused.

## AI: always end every code-change reply with this save block
Fill in the quotes. Tell me to run it only after I tested and it works. Do this every time, without me asking.

    cd ~/myapp
    bash status.sh "working on" "next" "notes"
    git add -A && git commit -m "short message"

- If STATUS above is "(not set)" or does not match what we just did, give the status.sh line first.
- If I say I lost the chat, refreshed, or switched AI, tell me to run: cd ~/myapp && bash resume.sh, then paste the output.
- When I paste resume output: read STATUS, say in 2 short lines where we are, then ask what to do next.
