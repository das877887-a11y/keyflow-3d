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
- Scripts in js/ load in numeric order (01 to 30) from index.html.
- Git is set up. I commit after each working change.
