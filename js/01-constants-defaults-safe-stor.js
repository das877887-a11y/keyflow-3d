    /* =====================================================
       1. CONSTANTS, DEFAULTS & SAFE STORAGE
    ===================================================== */
    const STORAGE_KEY = 'keyflow_3d_workbench_v2';
    const PX_PER_SEC = 74;
    const RATIO_PRESETS = {
      '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5],
      '4:3': [4, 3], '3:4': [3, 4], '3:2': [3, 2], '21:9': [21, 9]
    };
    const RES_BASE = { '720p': 720, '1080p': 1080, '4K': 2160 };

    function defaultLayerProps(extra = {}) {
      return {
        visible: true,
        is3D: false,
        parentId: null,
        start: 0,
        end: 5,
        mediaOffset: 0,
        px: 0, py: 0, pz: 0, ax: 50, ay: 50,
        rx: 0, ry: 0, rz: 0,
        scale: 1, flipX: false, flipY: false, labelColor: null,
        opacity: 1,
        brightness: 1,
        contrast: 1,
        saturation: 1,
        maskType: 0,
        maskFeather: 0.04,
        maskInvert: false,
        puppetBendX: 0,
        puppetBendY: 0,
        puppetTwist: 0,
        puppetSway: 0,
        warpWaveAmp: 0,
        warpWaveFreq: 4,
        warpBulge: 0,
        fxRgbSplit: 0,
        fxVignette: 0,
        fxPixelate: 0,
        fxShake: 0,
        blendMode: 'normal',
        speed: 1,
        volume: 1,
        muted: false,
        ease: 'easeInOut',
        keyframes: [],
        ...extra
      };
    }

    const STARTER_PROJECT = {
      id: 'proj-starter',
      name: 'text animation',
      ratioLabel: '9:16',
      ratioW: 9,
      ratioH: 16,
      resolution: '1080p',
      fps: 30,
      duration: 5,
      bg: '#090b0e',
      nextLayerId: 3,
      layers: [
        defaultLayerProps({
          id: 'cam-1', type: 'cameraNull', name: 'Camera Null', is3D: true,
          camDist: 7.4, fov: 50,
          keyframes: [
            { time: 0.0, px: 0, py: 0, pz: 0, rx: 8, ry: -22, rz: 0, scale: 1, camDist: 8.5, fov: 50, ease: 'easeInOut' },
            { time: 2.5, px: 0, py: 0.15, pz: 0, rx: -5, ry: 22, rz: 4, scale: 1, camDist: 6.2, fov: 50, ease: 'easeInOut' },
            { time: 5.0, px: 0, py: 0, pz: 0, rx: 8, ry: -22, rz: 0, scale: 1, camDist: 8.5, fov: 50, ease: 'easeInOut' }
          ]
        }),
        defaultLayerProps({
          id: 'text-2', type: 'text', name: 'KEYFLOW 3D', is3D: true,
          text: 'KEYFLOW\n3D', color: '#22c55e', glowColor: '#4ade80',
          font: 'Impact, "Arial Black", sans-serif', depth: 9,
          keyframes: [
            { time: 0.0, px: 0, py: -0.4, pz: -1.4, rx: 32, ry: -40, rz: -6, scale: 0.8, ease: 'easeOut' },
            { time: 1.4, px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, scale: 1.04, ease: 'easeInOut' },
            { time: 5.0, px: 0, py: 0, pz: 0, rx: -10, ry: 18, rz: 3, scale: 1.0, ease: 'easeInOut' }
          ]
        })
      ]
    };

    function loadProjects() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) return arr;
        }
      } catch (e) {}
      return [JSON.parse(JSON.stringify(STARTER_PROJECT))];
    }

    function saveProjects() {
      try {
        const clean = app.projects.map(p => ({
          ...p,
          layers: p.layers.map(l => {
            const copy = { ...l };
            if (copy.mediaSrc && copy.mediaSrc.startsWith('blob:')) copy.mediaSrc = '';
            if (copy.mediaSrc && copy.mediaSrc.length > 450000) copy.mediaSrc = '';
            if (copy.thumbSrc && copy.thumbSrc.length > 90000) copy.thumbSrc = '';
            return copy;
          })
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {}
    }
