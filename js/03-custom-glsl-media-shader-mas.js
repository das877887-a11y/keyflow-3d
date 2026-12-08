    /* =====================================================
       3. CUSTOM GLSL MEDIA SHADER (MASK + PUPPET + WARP + FX)
    ===================================================== */
    const LAYER_VERT = `
      uniform float uTime;
      uniform float uBendX;
      uniform float uBendY;
      uniform float uTwist;
      uniform float uSway;
      uniform float uWaveAmp;
      uniform float uWaveFreq;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 p = position;

        float nx = uv.x * 2.0 - 1.0;
        float ny = uv.y * 2.0 - 1.0;

        p.z += (nx * nx) * uBendX * 0.65;
        p.z += (ny * ny) * uBendY * 0.65;

        float angle = ny * uTwist * 1.4;
        float ca = cos(angle), sa = sin(angle);
        float rx = p.x * ca - p.z * sa;
        float rz = p.x * sa + p.z * ca;
        p.x = rx; p.z = rz;

        if (uSway > 0.001) {
          p.x += sin(uTime * 3.2 + uv.y * 3.5) * uSway * 0.25 * uv.y;
        }
        if (uWaveAmp > 0.001) {
          p.z += sin(uv.x * uWaveFreq * 3.14159 + uTime * 3.0) * uWaveAmp * 0.35;
          p.y += cos(uv.x * uWaveFreq * 2.4 + uTime * 2.4) * uWaveAmp * 0.14;
        }

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `;

    const LAYER_FRAG = `
      uniform sampler2D uMap;
      uniform sampler2D uMap2;
      uniform int uSmoothOn;
      uniform float uBlend;
      uniform sampler2D uMap3;
      uniform sampler2D uFlow;
      uniform vec2 uFlowSize;
      uniform float uFlowStr;
      uniform float uEdgeSafe;
      uniform int uWarpMode;
      uniform float uMotionBlur;
      uniform int uHasMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uBrightness;
      uniform float uContrast;
      uniform float uSaturation;
      uniform int uMaskType;
      uniform float uMaskFeather;
      uniform int uMaskInvert;
    uniform sampler2D uMaskTex;
    uniform float uHasMaskTex;
      uniform float uBulge;
      uniform float uRgbSplit;
      uniform float uVignette;
      uniform float uPixelate;
      uniform float uFxBlur; uniform float uFxGlow; uniform float uFxShOp; uniform vec2 uFxShOff; uniform float uFxShBlur;
      uniform vec3 uFxTint; uniform float uFxTintAmt; uniform float uFxGlitch; uniform float uFxT;
      varying vec2 vUv;

      vec2 kfDec(vec4 q) { return (vec2(q.r + q.g / 255.0, q.b + q.a / 255.0) - 0.5) * 24.0; }
      vec2 kfFlow(vec2 uv) {
        vec2 pos = uv * uFlowSize - 0.5;
        vec2 i0 = floor(pos);
        vec2 f = pos - i0;
        vec2 a = kfDec(texture2D(uFlow, (i0 + 0.5) / uFlowSize));
        vec2 b = kfDec(texture2D(uFlow, (i0 + vec2(1.5, 0.5)) / uFlowSize));
        vec2 c = kfDec(texture2D(uFlow, (i0 + vec2(0.5, 1.5)) / uFlowSize));
        vec2 d = kfDec(texture2D(uFlow, (i0 + 1.5) / uFlowSize));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) / uFlowSize;
      }

      vec4 sampleTex0(vec2 uv) {
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
        if (uHasMap == 1) { vec4 c = texture2D(uMap, uv); if (uSmoothOn == 1) c = mix(texture2D(uMap2, uv), c, uBlend);
          if (uSmoothOn == 2) {
            vec2 F = kfFlow(uv) * uFlowStr;
            vec2 uva = clamp(uv - F * uBlend, 0.0, 1.0);
            vec2 uvb = clamp(uv + F * (1.0 - uBlend), 0.0, 1.0);
            vec4 wa = texture2D(uMap2, uva);
            vec4 wb = texture2D(uMap3, uvb);
            vec4 pl = mix(texture2D(uMap2, uv), texture2D(uMap3, uv), uBlend);
            vec3 df = abs(wa.rgb - wb.rgb);
            float er = max(df.r, max(df.g, df.b));
            float lo = max(0.02, uEdgeSafe * 0.55);
            float hi = max(lo + 0.05, uEdgeSafe * 1.45);
            float conf = 1.0 - smoothstep(lo, hi, er);
            vec4 wrp = (uWarpMode == 2) ? wa : mix(wa, wb, uBlend);
            if (uWarpMode == 1) conf *= conf;
            c = mix(pl, wrp, conf);
            if (uMotionBlur > 0.005) {
              vec2 mb = F * uMotionBlur * 0.55;
              vec4 acc = c * 0.34;
              acc += mix(texture2D(uMap2, clamp(uva + mb * 0.5, 0.0, 1.0)), texture2D(uMap3, clamp(uvb + mb * 0.5, 0.0, 1.0)), uBlend) * 0.22;
              acc += mix(texture2D(uMap2, clamp(uva - mb * 0.5, 0.0, 1.0)), texture2D(uMap3, clamp(uvb - mb * 0.5, 0.0, 1.0)), uBlend) * 0.22;
              acc += mix(texture2D(uMap2, clamp(uva + mb, 0.0, 1.0)), texture2D(uMap3, clamp(uvb + mb, 0.0, 1.0)), uBlend) * 0.11;
              acc += mix(texture2D(uMap2, clamp(uva - mb, 0.0, 1.0)), texture2D(uMap3, clamp(uvb - mb, 0.0, 1.0)), uBlend) * 0.11;
              c = mix(c, acc, conf);
            }
          }
          return c; }
        return vec4(uColor, 1.0);
      }

      vec4 sampleTex(vec2 uv) {
        if (uFxBlur < 0.0001) return sampleTex0(uv);
        vec4 a = sampleTex0(clamp(uv, 0.001, 0.999)) * 0.2;
        for (int i = 0; i < 8; i++) {
          float t = float(i) * 0.785398;
          vec2 o = vec2(cos(t), sin(t)) * uFxBlur;
          a += sampleTex0(clamp(uv + o, 0.001, 0.999)) * 0.05;
          a += sampleTex0(clamp(uv + o * 0.5, 0.001, 0.999)) * 0.05;
        }
        return a;
      }

      void main() {
        vec2 uv = vUv;

        if (abs(uBulge) > 0.001) {
          vec2 d = uv - 0.5;
          float r = length(d);
          float factor = pow(max(r * 2.0, 0.0001), uBulge);
          uv = 0.5 + d * mix(1.0, factor, smoothstep(0.55, 0.0, r));
        }

        if (uFxGlitch > 0.001) {
          float row = floor(uv.y * 28.0);
          float n = fract(sin(row * 12.9898 + floor(uFxT * 14.0) * 78.233) * 43758.5453);
          if (n > 1.0 - uFxGlitch * 0.45) uv.x += (fract(n * 91.7) - 0.5) * 0.18 * uFxGlitch;
        }

        if (uPixelate > 0.001) {
          float cells = mix(140.0, 14.0, uPixelate);
          uv = floor(uv * cells) / cells;
        }

        vec4 col;
        if (uRgbSplit > 0.001) {
          vec2 off = vec2(uRgbSplit * 0.035, 0.0);
          float r = sampleTex(uv + off).r;
          vec4 g = sampleTex(uv);
          float b = sampleTex(uv - off).b;
          col = vec4(r, g.g, b, g.a);
        } else {
          col = sampleTex(uv);
        }

        col.rgb *= uBrightness;
        col.rgb = (col.rgb - 0.5) * uContrast + 0.5;
        float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        col.rgb = mix(vec3(luma), col.rgb, uSaturation);

        if (uVignette > 0.001) {
          float dist = length(vUv - 0.5) * 1.414;
          col.rgb *= 1.0 - smoothstep(0.4, 1.05, dist) * uVignette;
        }

        if (uFxTintAmt > 0.001) {
          float tl = dot(col.rgb, vec3(0.299, 0.587, 0.114));
          col.rgb = mix(col.rgb, uFxTint * (tl * 1.6 + 0.05), uFxTintAmt);
        }
        if (uFxGlow > 0.001) {
          vec3 gc = vec3(0.0); float ga = 0.0;
          for (int i = 0; i < 8; i++) {
            float t = float(i) * 0.785398;
            vec2 o = vec2(cos(t), sin(t)) * 0.025;
            vec4 s1 = sampleTex0(clamp(uv + o, 0.0, 1.0));
            vec4 s2 = sampleTex0(clamp(uv + o * 2.0, 0.0, 1.0));
            gc += s1.rgb * s1.a + s2.rgb * s2.a * 0.6; ga += s1.a + s2.a * 0.6;
          }
          gc /= 12.8; ga /= 12.8;
          col.rgb += max(gc - 0.4, 0.0) * uFxGlow * 2.0;
          col.a = max(col.a, ga * min(uFxGlow, 1.0) * 0.6);
        }
        if (uFxShOp > 0.001) {
          float sa = 0.0;
          for (int i = 0; i < 8; i++) {
            float t = float(i) * 0.785398;
            sa += sampleTex0(clamp(vUv - uFxShOff + vec2(cos(t), sin(t)) * uFxShBlur, 0.0, 1.0)).a;
          }
          sa = sa / 8.0 * uFxShOp;
          float oa = col.a + sa * (1.0 - col.a);
          col.rgb = col.rgb * col.a / max(oa, 0.001);
          col.a = oa;
        }

        float mask = 1.0;
        float f = max(0.004, uMaskFeather);
        if (uMaskType == 1) {
          float d = length(vUv - 0.5);
          mask = 1.0 - smoothstep(0.46 - f, 0.46 + f, d);
        } else if (uMaskType == 2) {
          vec2 q = abs(vUv - 0.5) - vec2(0.32);
          float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
          mask = 1.0 - smoothstep(-f, f, d);
        } else if (uMaskType == 3) {
          vec2 p = abs(vUv - 0.5);
          float d = p.x + p.y;
          mask = 1.0 - smoothstep(0.47 - f, 0.47 + f, d);
        }
        if (uMaskInvert == 1 && uMaskType > 0) mask = 1.0 - mask;
      if (uHasMaskTex > 0.5) mask *= texture2D(uMaskTex, vUv).r;

        float alpha = col.a * uOpacity * mask;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(clamp(col.rgb, 0.0, 1.5), alpha);
      }
    `;

    function configureNpotTexture(tex) {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      return tex;
    }

    function makeFxShaderMaterial(tex, colorHex) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex || null },
          uHasMap: { value: tex ? 1 : 0 },
          uMap2: { value: null }, uSmoothOn: { value: 0 }, uBlend: { value: 1 },
          uMap3: { value: null }, uFlow: { value: null }, uFlowSize: { value: new THREE.Vector2(1, 1) },
          uFlowStr: { value: 1.0 }, uEdgeSafe: { value: 0.22 }, uWarpMode: { value: 0 }, uMotionBlur: { value: 0.0 },
          uColor: { value: new THREE.Color(colorHex || '#ffffff') },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uBrightness: { value: 1 },
          uContrast: { value: 1 },
          uSaturation: { value: 1 },
          uMaskType: { value: 0 },
          uMaskFeather: { value: 0.04 },
          uMaskInvert: { value: 0 },
        uMaskTex: { value: null },
        uHasMaskTex: { value: 0 },
          uBendX: { value: 0 },
          uBendY: { value: 0 },
          uTwist: { value: 0 },
          uSway: { value: 0 },
          uWaveAmp: { value: 0 },
          uWaveFreq: { value: 4 },
          uBulge: { value: 0 },
          uRgbSplit: { value: 0 },
          uVignette: { value: 0 },
          uPixelate: { value: 0 },
          uFxBlur: { value: 0 }, uFxGlow: { value: 0 }, uFxShOp: { value: 0 }, uFxShOff: { value: new THREE.Vector2() }, uFxShBlur: { value: 0 },
          uFxTint: { value: new THREE.Vector3(1, 1, 1) }, uFxTintAmt: { value: 0 }, uFxGlitch: { value: 0 }, uFxT: { value: 0 }
        },
        vertexShader: LAYER_VERT,
        fragmentShader: LAYER_FRAG,
        transparent: true,
        side: THREE.DoubleSide
      });
    }

    // shortcut: WebGL1 maps extended Photoshop blend names onto Three.js Additive/Multiply/Subtractive/Normal modes
    function applyBlendMode(mat, mode) {
      if (!mat) return;
      let next = THREE.NormalBlending;
      if (['add', 'screen', 'lighten', 'colorDodge'].includes(mode)) next = THREE.AdditiveBlending;
      else if (['multiply', 'darken', 'colorBurn', 'linearBurn'].includes(mode)) next = THREE.MultiplyBlending;
      else if (['subtract', 'difference', 'exclusion'].includes(mode)) next = THREE.SubtractiveBlending;
      if (mat.blending !== next) { mat.blending = next; mat.needsUpdate = true; }
    }
