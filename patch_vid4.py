import sys
p = 'js/04-three-js-scene-engine.js'
s = open(p).read()
def rep(old, new, label):
    global s
    if s.count(old) != 1:
        sys.exit('FAILED anchor (%d matches): %s' % (s.count(old), label))
    s = s.replace(old, new)
rep("        if (el.readyState >= 1 && Math.abs(el.currentTime - tgt) > 0.05) {\n          try { el.currentTime = tgt; } catch {}\n        }\n        if (layer.type === 'video' && entry.texture) {\n          const exact = el.readyState >= 2 && !el.seeking && Math.abs(el.currentTime - tgt) <= 0.05;",
    "        if (el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - tgt) > 0.05) {\n          try { el.currentTime = tgt; } catch {}\n        }\n        if (layer.type === 'video' && entry.texture) {\n          const exact = el.readyState >= 2 && !el.seeking;",
    'scrub chase')
open(p, 'w').write(s)
print('patched4 ok')
