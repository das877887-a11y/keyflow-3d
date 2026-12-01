/* ===== 22. TOP-RIGHT PARENT POPOVER ===== */
const parentMenu = document.getElementById('parentMenu');
const topParentBtnEl = document.getElementById('topParentBtn');

function closeParentMenu() {
  if (parentMenu) parentMenu.classList.remove('open');
}

function parIsDescendant(candidateId, ancestorId) {
  if (!app.project || !candidateId || !ancestorId) return false;
  const seen = new Set();
  let curId = candidateId;
  while (curId && !seen.has(curId)) {
    if (curId === ancestorId) return true;
    seen.add(curId);
    const l = app.project.layers.find(x => x.id === curId);
    curId = l ? l.parentId : null;
  }
  return false;
}

function parLayerIcon(type) {
  if (type === 'null') {
    return '<svg width="17" height="17" viewBox="0 0 24 24"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><circle cx="12" cy="12" r="2.6"/><path d="M12 7v2M12 15v2M7 12h2M15 12h2"/></svg>';
  }
  if (type === 'media' || type === 'video') {
    return '<svg width="17" height="17" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.4" fill="currentColor" stroke="none"/><path d="M21 16l-5-5-6 6-2.5-2.5L3 19"/></svg>';
  }
  if (type === 'text') {
    return '<svg width="17" height="17" viewBox="0 0 24 24"><path d="M5 6h14M12 6v13M8 19h8"/></svg>';
  }
  if (type === '3d') {
    return '<svg width="17" height="17" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 21v-9m8-4.5L12 12 4 7.5"/></svg>';
  }
  if (type === 'shape') {
    return '<svg width="17" height="17" viewBox="0 0 24 24"><circle cx="9.5" cy="9.5" r="3.5"/><path d="M11 19h9l-4.5-8z"/></svg>';
  }
  return '<svg width="17" height="17" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5"/></svg>';
}

function renderParentMenu() {
  const sel = getSelectedLayer();
  if (!sel || !app.project) { closeParentMenu(); return; }

  const noneSvg = '<svg width="17" height="17" viewBox="0 0 24 24"><path d="M10 13a4 4 0 0 0 5.66 0l2.12-2.12a4 4 0 0 0-5.66-5.66L10.7 6.64"/><path d="M14 11a4 4 0 0 0-5.66 0L6.22 13.12a4 4 0 0 0 5.66 5.66l1.42-1.42"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
  const candidates = [...app.project.layers]
    .reverse()
    .filter(l => !['cameraNull', 'adjustment', 'audio'].includes(l.type));

  let html = `
    <button class="par-item ${!sel.parentId ? 'active' : ''}" data-par-id="">
      ${noneSvg}<span>None</span>
    </button>
  `;

  candidates.forEach(l => {
    const isSelf = l.id === sel.id;
    const isDisabled = isSelf || parIsDescendant(l.id, sel.id);
    const isActive = sel.parentId === l.id;
    const cls = [
      'par-item',
      l.type === 'null' ? 'is-null' : '',
      isActive ? 'active' : '',
      isDisabled ? 'disabled' : ''
    ].filter(Boolean).join(' ');
    html += `
      <button class="${cls}" data-par-id="${escapeHtml(l.id)}" ${isDisabled ? 'disabled' : ''}>
        ${parLayerIcon(l.type)}<span>${escapeHtml(l.name)}</span>
      </button>
    `;
  });

  parentMenu.innerHTML = html;
  parentMenu.querySelectorAll('[data-par-id]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const targetId = btn.dataset.parId || null;
      if (targetId === sel.parentId) { closeParentMenu(); return; }
      pushHistory();
      sel.parentId = targetId;
      syncHierarchyAndTransforms();
      saveProjects();
      renderEditor();
      closeParentMenu();
      const target = targetId ? app.project.layers.find(l => l.id === targetId) : null;
      showToast(target ? `Parented to ${target.name}` : 'Parent unlinked');
    };
  });
}

if (topParentBtnEl) {
  topParentBtnEl.onclick = e => {
    e.stopPropagation();
    if (typeof closeLayerMoreMenu === 'function') closeLayerMoreMenu();
    const sel = getSelectedLayer();
    if (!sel) return;
    if (parentMenu.classList.contains('open')) {
      closeParentMenu();
    } else {
      renderParentMenu();
      parentMenu.classList.add('open');
    }
  };
}

document.addEventListener('click', e => {
  if (
    parentMenu &&
    parentMenu.classList.contains('open') &&
    !parentMenu.contains(e.target) &&
    !(topParentBtnEl && topParentBtnEl.contains(e.target))
  ) {
    closeParentMenu();
  }
});
