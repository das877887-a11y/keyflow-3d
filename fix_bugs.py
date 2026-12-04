import sys
def rep(path, old, new, n=1):
    s = open(path).read()
    c = s.count(old)
    if c != n:
        sys.exit("FAIL %s: expected %d match, found %d for: %r" % (path, n, c, old[:60]))
    open(path, 'w').write(s.replace(old, new))
    print("ok", path)

V = 'js/28-vector-panel.js'
rep(V, "function vcRebuild(sel) {", "function vcRebuild(sel, save = true) {")
rep(V, "  updateVectorOverlay();\n  saveProjects();\n}\n\nfunction buildVectorTexture",
       "  updateVectorOverlay();\n  if (save) saveProjects();\n}\n\nfunction buildVectorTexture")
rep(V, "        vcRebuild(sel);\n      };\n      const onUp = () => {\n",
       "        vcRebuild(sel, false);\n      };\n      const onUp = () => {\n        saveProjects();\n")
rep(V, "      vcRebuild(sel);\n      vcUpdateReadout();\n    };\n    const onUp = () => {\n",
       "      vcRebuild(sel, false);\n      vcUpdateReadout();\n    };\n    const onUp = () => {\n      saveProjects();\n")
rep(V, "      newPt.inY = newPt.y - (hy - newPt.y);\n      vcRebuild(sel);\n    };\n    const onUp = () => {\n",
       "      newPt.inY = newPt.y - (hy - newPt.y);\n      vcRebuild(sel, false);\n    };\n    const onUp = () => {\n      saveProjects();\n")

M = 'js/08-fixed-add-media-screen-robus.js'
rep(M, "        el.onloadedmetadata = () => res(isFinite(el.duration) && el.duration > 0 ? Math.min(60, el.duration) : fallback);\n        el.onerror = () => res(fallback);\n",
       "        const fin = v => { el.onloadedmetadata = el.onerror = null; try { el.removeAttribute('src'); el.load(); } catch (e) {} res(v); };\n        el.onloadedmetadata = () => fin(isFinite(el.duration) && el.duration > 0 ? Math.min(60, el.duration) : fallback);\n        el.onerror = () => fin(fallback);\n")
rep(M, "            aspect: (v.videoWidth || 16) / Math.max(1, v.videoHeight || 9),\n            thumb\n          });\n",
       "            aspect: (v.videoWidth || 16) / Math.max(1, v.videoHeight || 9),\n            thumb\n          });\n          v.onloadeddata = v.onerror = null;\n          try { v.removeAttribute('src'); v.load(); } catch (e) {}\n")

S = 'js/31-3d-studio.js'
rep(S, "  const tex = new THREE.Texture();\n  const img = new Image();\n  img.onload = () => { tex.image = img; configureNpotTexture(tex); };\n  img.src = dataUrl;\n  d3TexCache.set(dataUrl, tex);",
       "  const tex = new THREE.Texture();\n  const img = new Image();\n  img.onload = () => { tex.image = img; configureNpotTexture(tex); };\n  img.src = dataUrl;\n  if (d3TexCache.size >= 24) {\n    const oldest = d3TexCache.keys().next().value;\n    const ot = d3TexCache.get(oldest);\n    d3TexCache.delete(oldest);\n    if (ot && ot.dispose) ot.dispose();\n  }\n  d3TexCache.set(dataUrl, tex);")
rep(S, "        tex.needsUpdate = true;\n        s3d.envTex = tex;", "        tex.needsUpdate = true;\n        if (s3d.envTex && s3d.envTex.dispose) s3d.envTex.dispose();\n        s3d.envTex = tex;")
rep(S, "clrEnv.onclick = () => { s3d.envTex = null;", "clrEnv.onclick = () => { if (s3d.envTex && s3d.envTex.dispose) s3d.envTex.dispose(); s3d.envTex = null;")

E = 'js/04-three-js-scene-engine.js'
rep(E, "      let entry = runtimeMedia.get(layer.id);\n      if (entry && entry.src === layer.mediaSrc && entry.el) return entry;\n",
       "      let entry = runtimeMedia.get(layer.id);\n      if (entry && entry.src === layer.mediaSrc && entry.el) return entry;\n      if (entry) { runtimeMedia.delete(layer.id); disposeRuntimeEntry(entry); }\n")
rep(E, "          const img = new Image();\n          img.onload = () => {\n            if (objectMap.get(layer.id) !== group) return;\n",
       "          const img = new Image();\n          const reqSrc = layer.mediaSrc;\n          img.onload = () => {\n            if (objectMap.get(layer.id) !== group || layer.mediaSrc !== reqSrc || mat.uniforms.uHasMap.value) return;\n")

C = 'js/01-constants-defaults-safe-stor.js'
rep(C, "        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));\n      } catch (e) {}",
       "        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));\n      } catch (e) {\n        if (typeof showToast === 'function' && Date.now() - (window._quotaToastAt || 0) > 8000) { window._quotaToastAt = Date.now(); showToast('Storage full - remove unused media/fonts'); }\n      }")
T = 'js/26-text-panel.js'
rep(T, "try { localStorage.setItem(TX_CUSTOM_FONTS_KEY, JSON.stringify(txState.importedFonts)); } catch {}",
       "try { localStorage.setItem(TX_CUSTOM_FONTS_KEY, JSON.stringify(txState.importedFonts)); } catch { if (typeof showToast === 'function') showToast('Storage full - remove unused fonts'); }")

rep(E, "            const m = new THREE.Mesh(geo, backMat);\n            m.position.z = startZ - i * step;\n",
       "            const m = new THREE.Mesh(geo, backMat);\n            m.userData.isBack = true;\n            m.position.z = startZ - i * step;\n")
rep(T, "  const newTex = buildStyledTextTexture(layer, false);\n  const disposed = new Set();\n  group.traverse(child => {\n    if (child.material && child.material.uniforms && child.material.uniforms.uMap) {\n      const old = child.material.uniforms.uMap.value;\n      child.material.uniforms.uMap.value = newTex;\n      if (old && old !== newTex",
       "  const newTex = buildStyledTextTexture(layer, false);\n  let hasBack = false;\n  group.traverse(c => { if (c.userData && c.userData.isBack) hasBack = true; });\n  const newBack = hasBack ? buildStyledTextTexture(layer, true) : null;\n  const disposed = new Set();\n  group.traverse(child => {\n    if (child.material && child.material.uniforms && child.material.uniforms.uMap) {\n      const old = child.material.uniforms.uMap.value;\n      const nt = (child.userData && child.userData.isBack && newBack) ? newBack : newTex;\n      child.material.uniforms.uMap.value = nt;\n      if (old && old !== nt")

X = 'js/15-transport-settings-export.js'
rep(X, "      if (Array.isArray(sel.maskKfs)) sel.maskKfs.forEach(k => times.push(k.time));\n",
       "      if (Array.isArray(sel.maskKfs)) sel.maskKfs.forEach(k => times.push(k.time));\n      (sel.masks || []).forEach(m => { if (m && Array.isArray(m.kf)) m.kf.forEach(k => times.push(k.time)); });\n")

L = 'js/24-layers-menu.js'
rep(L, "function lmPasteProperties() {\n  const targets = lmGetSelectedLayers();\n  if (!lmMenuState.clipboard.length || !targets.length) return;\n  const src = lmMenuState.clipboard[0].data;\n",
       "function lmPasteProperties(srcOverride) {\n  const targets = lmGetSelectedLayers();\n  if ((!srcOverride && !lmMenuState.clipboard.length) || !targets.length) return;\n  const src = srcOverride || lmMenuState.clipboard[0].data;\n")
rep(L, "        lmMenuState.clipboard = [{ data: p.data, origId: null }];\n        lmPasteProperties();\n", "        lmPasteProperties(p.data);\n")
print("ALL DONE")
