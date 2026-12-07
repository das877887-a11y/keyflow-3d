/* 00. Luma UI vocabulary map (loaded first; internal IDs/keys/classes unchanged) */
(function () {
  'use strict';
  var LUMA_LABELS = {
    layers: {
      media: 'Clips',
      text: 'Type',
      solid: 'Color',
      adjustment: 'Grade',
      '3d': '3D',
      shape: 'Shape',
      nullLayer: 'Anchor',
      vector: 'Draw',
      camera: 'Lens'
    },
    d3Menu: {
      importModel: 'Bring in model',
      importHint: 'GLB, GLTF or OBJ model',
      text3d: 'Type in 3D',
      text3dHint: 'Extruded type with depth',
      light: 'Spotlight',
      lightHint: 'Casts shadows on 3D layers',
      scene3d: 'Stage',
      scene3dHint: 'Floor, fog and stage look'
    },
    studio3d: {
      modes: { model: 'Shape', rig: 'Pose', anim: 'Motion' },
      tabs: { text: 'Type', material: 'Surface', lights: 'Light', view: 'Frame' },
      overlay: { resetView: 'Recenter', xray: 'See-through', hidePanel: 'Focus' },
      noBones: 'No skeleton in this model yet.',
      noAnim: 'This model brings no motion of its own.',
      editPrefix: 'Frame '
    },
    framePrefix: 'Frame ',
    emptyTimeline: 'Drop a clip or layer in to start shaping your scene.'
  };

  window.LUMA_LABELS = LUMA_LABELS;
  window.kfLabel = function (path, fallback) {
    var parts = String(path || '').split('.');
    var cur = LUMA_LABELS;
    for (var i = 0; i < parts.length; i++) {
      if (!cur || typeof cur !== 'object' || !(parts[i] in cur)) return fallback;
      cur = cur[parts[i]];
    }
    return typeof cur === 'string' ? cur : fallback;
  };
})();
