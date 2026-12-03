import sys
p = 'js/04-three-js-scene-engine.js'
s = open(p).read()
def rep(old, new, label):
    global s
    if s.count(old) != 1:
        sys.exit('FAILED anchor (%d matches): %s' % (s.count(old), label))
    s = s.replace(old, new)

rep("""      el.addEventListener('seeked', () => { if (!app.playing && typeof evaluateAll === 'function') evaluateAll(); });
      el.addEventListener('loadedmetadata', () => { try { if (!app.playing && el.currentTime === 0) el.currentTime = 0.001; } catch {} });
      el.addEventListener('loadeddata', () => { if (entry.texture) entry.texture.needsUpdate = true; if (typeof evaluateAll === 'function') evaluateAll(); });""",
"""      if (entry.texture) {
        // no automatic uploads while paused/seeking (that is what produced the black frames)
        entry.texture.update = function () {
          const v = this.image;
          if (app.playing && v && v.readyState >= 2 && !v.seeking) this.needsUpdate = true;
        };
      }
      const markReady = () => {
        if (app.playing) return;
        let done = false;
        const go = () => {
          if (done || el.seeking) return;
          done = true;
          entry.frameReady = true;
          entry.lastExactT = -1;
          if (!app.playing && typeof evaluateAll === 'function') evaluateAll();
        };
        if (el.requestVideoFrameCallback) { try { el.requestVideoFrameCallback(go); } catch {} setTimeout(go, 300); }
        else setTimeout(go, 60);
      };
      el.addEventListener('seeked', markReady);
      el.addEventListener('loadedmetadata', () => { try { if (!app.playing && el.currentTime === 0) { entry.frameReady = false; el.currentTime = 0.001; } } catch {} });
      el.addEventListener('loadeddata', () => { if (entry.frameReady === undefined) { entry.frameReady = false; markReady(); } });""",
"listeners")

rep("""        if (el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - tgt) > 0.05) {
          try { el.currentTime = tgt; } catch {}
        }""",
"""        if (el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - tgt) > 0.05) {
          entry.frameReady = false;
          try { el.currentTime = tgt; } catch {}
        }""", "paused seek")

rep("          const exact = el.readyState >= 2 && !el.seeking;",
    "          const exact = el.readyState >= 2 && !el.seeking && entry.frameReady !== false;", "exact gate")

rep("      if (app.playing) {\n        if (layer.type === 'video' && entry.texture && entry.texture.image !== el && el.readyState >= 2 && !el.seeking) {",
    "      if (app.playing) {\n        entry.frameReady = true;\n        if (layer.type === 'video' && entry.texture && entry.texture.image !== el && el.readyState >= 2 && !el.seeking) {", "playing ready")
open(p, 'w').write(s)
print('patched5 ok')
