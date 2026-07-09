/* ui-nav.js — 그룹 선택·정렬·컨텍스트 메뉴·패널 전환·캔버스 클릭 처리 */
/* ══════════════════════════════════════════
   그룹 선택 / 해제
══════════════════════════════════════════ */
function selectGroup(gi, innerEl) {
  /* 이미지 편집 모드는 종료 (편집 중 그룹 조작 방지) */
  if (activeImgKey) exitImgEditMode();
  selectedGi = gi;
  /* 모든 group-inner에서 grp-selected 제거 후 해당 inner에만 적용 */
  document.querySelectorAll('.group-inner').forEach(function(el) {
    el.classList.remove('grp-selected');
  });
  /* 모든 그룹 높이 핸들 숨김 */
  document.querySelectorAll('.grp-height-handle').forEach(function(el) {
    el.classList.remove('visible');
  });
  /* 모든 dock-tb 숨김 */
  document.querySelectorAll('.dock-tb').forEach(function(el) {
    el.classList.remove('visible');
  });
  if (innerEl) {
    innerEl.classList.add('grp-selected');
    /* 해당 그룹의 높이 핸들 표시 */
    var g = innerEl.closest('.group');
    if (g) {
      var hh = g.querySelector('.grp-height-handle');
      if (hh) hh.classList.add('visible');
      /* dock-tb 표시 */
      var dock = g.querySelector('.dock-tb');
      if (dock) dock.classList.add('visible');
    }
  }
}

function deselectGroup() {
  selectedGi = null;
  selKeys = []; selKey = null;
  hideGroupToolbar();
  document.querySelectorAll('.group-inner').forEach(function(el) {
    el.classList.remove('grp-selected');
  });
  document.querySelectorAll('.grp-height-handle').forEach(function(el) {
    el.classList.remove('visible');
  });
  document.querySelectorAll('.dock-tb').forEach(function(el) {
    el.classList.remove('visible');
  });
  /* 블록이 선택된 상태면 패널 유지, 아니면 블록 패널만 닫기 (탭 전환 없음) */
  if (!selKey) { document.getElementById('panel-block').classList.remove('active'); hideTxtFormatBar(); }
}

/* ══════════════════════════════════════════
   높이 맞추기 (기능 2)
══════════════════════════════════════════ */
function alignGroupHeight(mode) {
  if (selectedGi === null) return;
  var grp = _grp(selectedGi);
  if (!grp || grp.cols.length < 2) { showToast('열이 2개 이상이어야 합니다'); return; }

  /* 각 열의 총 높이 계산 */
  var colHeights = grp.cols.map(function(col) {
    return col.rows.reduce(function(s, r) { return s + r.h; }, 0)
           + gaps.blk * Math.max(0, col.rows.length - 1);
  });

  var targetH = (mode === 'max')
    ? Math.max.apply(null, colHeights)
    : Math.min.apply(null, colHeights);

  var skipped = 0;
  grp.cols.forEach(function(col, ci) {
    var currentH = colHeights[ci];
    if (currentH === targetH) return;
    var lastBi = col.rows.length - 1;
    var lastBlk = col.rows[lastBi];
    var diff = targetH - currentH;
    var newH = lastBlk.h + diff;
    /* 최소 높이 제약 — 줄이는 방향일 때만 적용 */
    if (diff < 0) {
      var minH = getBlkMinH(selectedGi, ci, lastBi);
      if (newH < minH) { skipped++; return; }
    }
    lastBlk.h = Math.round(newH);
  });

  if (skipped > 0) showToast(skipped + '개 열은 최소 높이 제약으로 조정 생략됨');
  render();
  /* render 후 그룹 선택 복원 */
  requestAnimationFrame(function() {
    var gEl = document.querySelectorAll('.group')[selectedGi];
    if (gEl) {
      var innerEl = gEl.querySelector('.group-inner');
      if (innerEl) selectGroup(selectedGi, innerEl);
    }
  });
}

/* ══════════════════════════════════════════
   열 너비 균등 대칭 (기능 3)
══════════════════════════════════════════ */
/* ── 그룹 바운딩박스 계산 ── */
function _grpBBox(groupId) {
  var blks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (!blks.length) return null;
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  blks.forEach(function(b) {
    if (b.x < minX)         minX = b.x;
    if (b.y < minY)         minY = b.y;
    if (b.x + b.w > maxX)  maxX = b.x + b.w;
    if (b.y + b.h > maxY)  maxY = b.y + b.h;
  });
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/* ── 그룹 툴바 표시/숨김 — 상단 고정 pill bar (design_handoff_gridmaker_ui ③) ──
   기존 우측 플로팅 카드(sheet-pad 내 absolute)를 텍스트 툴바와 동일한
   .floating-bar(canvas-area 상단 중앙, 드롭인 모션)로 교체. 바 자체는
   index.html 정적 마크업(#grp-toolbar)이고 여기서는 상태 동기화만 수행.
   정렬·분배는 기존과 동일한 1회성 동작 — 세그먼트 active는 이번 선택 세션에서
   마지막으로 누른 버튼 표시(영속 상태 아님, 선택 해제 시 초기화). */
var _gpbGroupId = null; /* pill bar 조작 대상 그룹 id */

function showGroupToolbar(groupId) {
  var pad = document.getElementById('sheet-pad');
  if (!pad) return;
  var bbox = _grpBBox(groupId);
  if (!bbox) return;

  /* 오버레이·라벨 칩은 위치 종속 — 제거 후 재생성 (bar는 고정 요소라 재생성 없음) */
  var ov0 = document.getElementById('grp-selection-overlay');
  if (ov0) ov0.remove();
  var chip0 = document.getElementById('grp-label-chip');
  if (chip0) chip0.remove();

  /* 그룹 선택 오버레이 — 실선 프레임 (inset -5px) */
  var ov = document.createElement('div');
  ov.id = 'grp-selection-overlay';
  ov.className = 'grp-selection-overlay';
  ov.style.left   = (bbox.x - 5) + 'px';
  ov.style.top    = (bbox.y - 5) + 'px';
  ov.style.width  = (bbox.w + 10) + 'px';
  ov.style.height = (bbox.h + 10) + 'px';
  pad.appendChild(ov);

  /* "그룹·N개" 라벨 칩 — 블록보다 높은 z-index (bug 1 방지) */
  var grpBlksCount = blocks.filter(function(b) { return b.groupId === groupId; }).length;
  var chip = document.createElement('div');
  chip.id = 'grp-label-chip';
  chip.className = 'grp-label-chip';
  chip.textContent = '그룹 · ' + grpBlksCount + '개';
  chip.style.left = (bbox.x - 5 - 4 + 1) + 'px';
  chip.style.top  = (bbox.y - 5 - 13) + 'px';
  pad.appendChild(chip);

  /* pill bar 동기화 + 표시 */
  var tb = document.getElementById('grp-toolbar');
  if (!tb) return;
  if (_gpbGroupId !== groupId) {
    /* 다른 그룹으로 전환 — 세그먼트 active 초기화 */
    tb.querySelectorAll('.gpb-seg-cell.on, .gpb-dist.on').forEach(function(b) { b.classList.remove('on'); });
  }
  _gpbGroupId = groupId;
  var canDist = grpBlksCount >= 3;
  ['gpb-dist-h', 'gpb-dist-v'].forEach(function(id) {
    var b = document.getElementById(id);
    if (b) b.disabled = !canDist;
  });
  /* 드롭인 모션: OUT 진행 중이었다면 취소 후 표시 (재호출 시 .show 유지 — 모션 재생 없음) */
  tb.classList.remove('hiding');
  clearTimeout(tb._hideT);
  tb.classList.add('show');
}

function hideGroupToolbar() {
  var ov = document.getElementById('grp-selection-overlay');
  if (ov) ov.remove();
  var chip = document.getElementById('grp-label-chip');
  if (chip) chip.remove();
  _gpbGroupId = null;
  var tb = document.getElementById('grp-toolbar');
  if (!tb || !tb.classList.contains('show')) return; /* 이미 숨김 — 이중 실행 방지 */
  tb.classList.remove('show');
  tb.querySelectorAll('.gpb-seg-cell.on, .gpb-dist.on').forEach(function(b) { b.classList.remove('on'); });
  /* 드롭인 모션 OUT — 애니메이션(0.25s) 종료 후 display:none 복귀 */
  tb.classList.add('hiding');
  clearTimeout(tb._hideT);
  tb._hideT = setTimeout(function() { tb.classList.remove('hiding'); }, 300);
}

/* ── pill bar 버튼 핸들러 (index.html onclick) ── */
function gpbDuplicate() { if (_gpbGroupId == null) return; duplicateGroup(_gpbGroupId); }
function gpbFlip()      { if (_gpbGroupId == null) return; flipGroupBlocks(_gpbGroupId); }
function gpbUngroup()   { if (_gpbGroupId == null) return; ungroupBlocks(_gpbGroupId); }

function gpbAlign(dir, btn) {
  if (_gpbGroupId == null) return;
  alignGroupBlocks(_gpbGroupId, dir);
  /* 같은 세그먼트 내 단일 active (블록 이동 애니메이션 없음 — 즉시 반영) */
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.gpb-seg-cell').forEach(function(b) { b.classList.remove('on'); });
    btn.classList.add('on');
  }
}

function gpbDistribute(dir, btn) {
  if (_gpbGroupId == null) return;
  distributeGroupBlocks(_gpbGroupId, dir);
  if (btn) {
    document.querySelectorAll('.gpb-dist.on').forEach(function(b) { b.classList.remove('on'); });
    btn.classList.add('on');
  }
}

/* ── 그룹 정렬 ── */
function alignGroupBlocks(groupId, dir) {
  var grpBlks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (grpBlks.length < 2) return;
  saveHistory();
  var bbox = _grpBBox(groupId);
  grpBlks.forEach(function(b) {
    if      (dir === 'left')     b.x = bbox.x;
    else if (dir === 'right')    b.x = bbox.x + bbox.w - b.w;
    else if (dir === 'center-h') b.x = Math.round(bbox.x + bbox.w / 2 - b.w / 2);
    else if (dir === 'top')      b.y = bbox.y;
    else if (dir === 'bottom')   b.y = bbox.y + bbox.h - b.h;
    else if (dir === 'center-v') b.y = Math.round(bbox.y + bbox.h / 2 - b.h / 2);
  });
  render();
  showGroupToolbar(groupId);
}

function distributeGroupBlocks(groupId, dir) {
  var grpBlks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (grpBlks.length < 3) return;
  saveHistory();
  if (dir === 'distribute-h') {
    var sh = grpBlks.slice().sort(function(a, b) { return a.x - b.x; });
    var totalW = sh.reduce(function(s, b) { return s + b.w; }, 0);
    var rightEdge = Math.max.apply(null, sh.map(function(b) { return b.x + b.w; }));
    var spanW = rightEdge - sh[0].x;
    var gapH = (spanW - totalW) / (sh.length - 1);
    var cx = sh[0].x;
    sh.forEach(function(b) { b.x = Math.round(cx); cx += b.w + gapH; });
  } else if (dir === 'distribute-v') {
    var sv = grpBlks.slice().sort(function(a, b) { return (a.y + a.h / 2) - (b.y + b.h / 2); });
    var firstCY = sv[0].y + sv[0].h / 2;
    var lastCY  = sv[sv.length - 1].y + sv[sv.length - 1].h / 2;
    var stepV   = (lastCY - firstCY) / (sv.length - 1);
    sv.forEach(function(b, i) { b.y = Math.round(firstCY + stepV * i - b.h / 2); });
  }
  render();
  showGroupToolbar(groupId);
}

/* ── 그룹 좌우 반전 ── */
function flipGroupBlocks(groupId) {
  var grpBlks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (grpBlks.length < 2) return;
  saveHistory();
  var minX = Math.min.apply(null, grpBlks.map(function(b) { return b.x; }));
  var maxX = Math.max.apply(null, grpBlks.map(function(b) { return b.x + b.w; }));
  var centerX = (minX + maxX) / 2;
  grpBlks.forEach(function(b) {
    b.x = Math.round(2 * centerX - b.x - b.w);
  });
  render();
}

/* ── 그룹 복사 ── */
function duplicateGroup(groupId) {
  var grpBlks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (!grpBlks.length) return;
  saveHistory();
  var minX = Math.min.apply(null, grpBlks.map(function(b) { return b.x; }));
  var maxX = Math.max.apply(null, grpBlks.map(function(b) { return b.x + b.w; }));
  var offsetX = maxX - minX + gaps.pad;
  var newGid = 'g_' + _nextBlkId();
  grpBlks.forEach(function(b) {
    var clone = JSON.parse(JSON.stringify(b));
    clone.id      = _nextBlkId();
    clone.groupId = newGid;
    clone.x       = b.x + offsetX;
    blocks.push(clone);
  });
  /* 캔버스 너비 확장 — updateCanvasWidth()는 내부 render()를 포함하므로
     더블 렌더 방지를 위해 DOM 갱신만 인라인 처리 */
  var reqW = Math.max.apply(null, blocks.map(function(b) { return b.x + b.w; })) + gaps.pad;
  if (reqW > canvasW) {
    /* 상한·하한은 _setStageWidth가 일괄 적용(Phase 4) — UI는 적용된 canvasW로 동기화 */
    _setStageWidth(reqW, 'center');
    _updateSliderUI('sl-canvas-w', canvasW);
    var _snW = document.getElementById('sn-canvas-w'); if (_snW) _snW.value = canvasW;
  }
  render();
  /* 복사된 그룹 자동 선택 */
  var newBlkIds = blocks.filter(function(b) { return b.groupId === newGid; }).map(function(b) { return b.id; });
  selectedGi = newGid;
  selKeys    = newBlkIds;
  selKey     = null;
  showGroupToolbar(newGid);
  showToast('그룹이 복제되었습니다');
}

/* ── 그룹 삭제 [0705-14] ──
   그룹이 통째로 선택된 상태에서 Delete/Backspace. 블록 삭제와 달리 selKeys에 의존하지 않고
   groupId로 직접 수집 — selectGroup()은 selKeys를 채우지 않으므로(캔버스 클릭 선택 경로). */
function deleteGroup(groupId) {
  var grpBlks = blocks.filter(function(b) { return b.groupId === groupId; });
  if (!grpBlks.length) return;
  /* 잠긴 블록이 하나라도 있으면 그룹째 삭제 차단 — 블록 키보드 삭제와 동일 규칙 */
  if (grpBlks.some(function(b) { return b.locked; })) {
    showToast('잠긴 블록이 있어 삭제할 수 없습니다');
    return;
  }
  saveHistory();
  var ids = grpBlks.map(function(b) { return b.id; });
  blocks = blocks.filter(function(b) { return ids.indexOf(b.id) === -1; });
  selectedGi = null; selKeys = []; selKey = null; _grpIndividualMode = false;
  hideGroupToolbar(); hideAlignToolbar(); hideTxtFormatBar();
  render();
  showCanvasPanel();
  showToast('그룹이 삭제되었습니다');
}

/* ── 그룹 해제 ── */
function ungroupBlocks(groupId) {
  saveHistory();
  blocks.forEach(function(b) { if (b.groupId === groupId) b.groupId = null; });
  selectedGi = null;
  selKeys = []; selKey = null;
  hideGroupToolbar();
  hideAlignToolbar();
  render();
  showToast('그룹이 해제되었습니다');
}


/* ══════════════════════════════════════════
   스텝 8 — 정렬 툴바
══════════════════════════════════════════ */
function _selBBox() {
  var keys = selKeys.length > 0 ? selKeys : (selKey ? [selKey] : []);
  if (keys.length === 0) return null;
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  keys.forEach(function(k) {
    var b = getBlkByKey(k);
    if (!b) return;
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
    if (b.y + b.h > maxY) maxY = b.y + b.h;
  });
  if (minX === Infinity) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function alignSelBlks(mode) {
  var keys = selKeys.length > 0 ? selKeys : (selKey ? [selKey] : []);
  if (keys.length < 2) return;
  var bbox = _selBBox();
  if (!bbox) return;
  saveHistory();
  keys.forEach(function(k) {
    var b = getBlkByKey(k);
    if (!b) return;
    switch (mode) {
      case 'left':    b.x = bbox.x; break;
      case 'right':   b.x = bbox.x + bbox.w - b.w; break;
      case 'top':     b.y = bbox.y; break;
      case 'bottom':  b.y = bbox.y + bbox.h - b.h; break;
      case 'centerH': b.x = Math.round(bbox.x + (bbox.w - b.w) / 2); break;
      case 'centerV': b.y = Math.round(bbox.y + (bbox.h - b.h) / 2); break;
    }
  });
  render();
  if (selKeys.length >= 2) showAlignToolbar();
}

function showAlignToolbar() {
  hideAlignToolbar();
  if (selKeys.length < 2) return;
  var pad = document.getElementById('sheet-pad');
  if (!pad) return;
  var bbox = _selBBox();
  if (!bbox) return;

  var tb = document.createElement('div');
  tb.id = 'align-toolbar';
  tb.className = 'align-toolbar';

  var TOOLBAR_W = 204; /* 버튼 26px × 6 + sep 7px × 1 + padding = 약 200px */
  tb.style.left = Math.round(bbox.x + bbox.w / 2 - TOOLBAR_W / 2) + 'px';
  tb.style.top  = Math.max(0, bbox.y - 44) + 'px';

  function mkAlignBtn(svgPath, title, mode) {
    var btn = document.createElement('button');
    btn.title = title;
    btn.innerHTML = svgPath;
    btn.addEventListener('mousedown', function(e) { e.stopPropagation(); });
    btn.addEventListener('click', function(e) { e.stopPropagation(); alignSelBlks(mode); });
    return btn;
  }

  /* 좌 정렬 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="2" y="2" width="1.5" height="10" rx="0.75" fill="currentColor"/><rect x="4" y="3.5" width="7" height="2.5" rx="1" fill="currentColor"/><rect x="4" y="8" width="5" height="2.5" rx="1" fill="currentColor"/></svg>', '왼쪽 정렬', 'left'));
  /* 수평 중앙 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="6.25" y="1" width="1.5" height="12" rx="0.75" fill="currentColor"/><rect x="2.5" y="3" width="9" height="2.5" rx="1" fill="currentColor"/><rect x="3.5" y="8" width="7" height="2.5" rx="1" fill="currentColor"/></svg>', '수평 중앙 정렬', 'centerH'));
  /* 우 정렬 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="10.5" y="2" width="1.5" height="10" rx="0.75" fill="currentColor"/><rect x="3" y="3.5" width="7" height="2.5" rx="1" fill="currentColor"/><rect x="5" y="8" width="5" height="2.5" rx="1" fill="currentColor"/></svg>', '오른쪽 정렬', 'right'));

  var sep = document.createElement('div'); sep.className = 'align-toolbar-sep';
  tb.appendChild(sep);

  /* 상 정렬 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="2" y="2" width="10" height="1.5" rx="0.75" fill="currentColor"/><rect x="3.5" y="4" width="2.5" height="7" rx="1" fill="currentColor"/><rect x="8" y="4" width="2.5" height="5" rx="1" fill="currentColor"/></svg>', '위쪽 정렬', 'top'));
  /* 수직 중앙 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="1" y="6.25" width="12" height="1.5" rx="0.75" fill="currentColor"/><rect x="3" y="2.5" width="2.5" height="9" rx="1" fill="currentColor"/><rect x="8" y="3.5" width="2.5" height="7" rx="1" fill="currentColor"/></svg>', '수직 중앙 정렬', 'centerV'));
  /* 하 정렬 */
  tb.appendChild(mkAlignBtn('<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="2" y="10.5" width="10" height="1.5" rx="0.75" fill="currentColor"/><rect x="3.5" y="3" width="2.5" height="7" rx="1" fill="currentColor"/><rect x="8" y="5" width="2.5" height="5" rx="1" fill="currentColor"/></svg>', '아래쪽 정렬', 'bottom'));

  pad.appendChild(tb);
}

function hideAlignToolbar() {
  var tb = document.getElementById('align-toolbar');
  if (tb) tb.remove();
}

/* ══════════════════════════════════════════
   스텝 6 — 다중 선택 → 그룹화
══════════════════════════════════════════ */
function groupFromSelection() {
  var targets = selKeys.length > 1 ? selKeys.slice() : [];
  if (targets.length < 2) { showToast('블록을 2개 이상 선택하세요 (Shift+클릭)'); return; }
  saveHistory();
  var newGid = 'g_' + Date.now();
  targets.forEach(function(key) {
    var blk = getBlkByKey(key);
    if (blk) blk.groupId = newGid;
  });
  selectedGi = newGid;
  selKeys = targets.slice();
  selKey = targets[targets.length - 1];
  render();
  showToast(targets.length + '개 블록으로 새 그룹을 만들었습니다');
}

function showCanvasPanel() {
  document.getElementById('panel-block').classList.remove('active');
  /* 텍스트 서식 툴바 숨김 */
  hideTxtFormatBar();
  /* 마지막 활성 nav 탭(preset/canvas/header) 복원 */
  var lastNav = showCanvasPanel._lastNav || 'canvas';
  switchNav(lastNav);
}

/* 패널 전환 없이 블록 선택만 정리 — 이미지(스티커) 선택 시 상호배제용 (deselect()는 탭/패널까지 건드려 무거움) */
function _deselectBlocksOnly() {
  if (selectedGi !== null) { selectedGi = null; hideGroupToolbar(); }
  if (!selKey && selKeys.length === 0) return;
  var prevBlk = getSelBlk();
  if (prevBlk && prevBlk.type === 'colorchip') prevBlk._activeChipId = null;
  selKey = null;
  selKeys = [];
  document.querySelectorAll('.blk').forEach(function(el) {
    var bdata = getBlkByKey(el.dataset.key);
    el.classList.remove('selected');
    el.style.outline = ''; el.style.outlineOffset = '';
    if (bdata) el.style.boxShadow = _blkNormalBoxShadow(bdata);
  });
  document.querySelectorAll('.cc-chip.active').forEach(function(chipEl) {
    chipEl.classList.remove('active');
  });
  hideAlignToolbar();
  hideTxtFormatBar();
  if (activeImgKey) exitImgEditMode();
}

function deselect() {
  var wasHeader = (selKey === 'header');
  /* 컬러칩 active 칩 초기화 */
  if (selKey) {
    var prevBlk = getSelBlk();
    if (prevBlk && prevBlk.type === 'colorchip') prevBlk._activeChipId = null;
  }
  selKey = null;
  selKeys = [];
  selectedGi = null;
  _grpIndividualMode = false;
  hideGroupToolbar();
  hideAlignToolbar();
  /* DOM 선택 표시 정리 */
  document.querySelectorAll('.blk').forEach(function(blkEl) {
    blkEl.style.outline = ''; blkEl.style.outlineOffset = '';
    blkEl.classList.remove('selected');
  });
  /* 컬러칩 active 칩 표시 정리 — render()가 가드로 스킵되는 타이밍에도 항상 클린업 */
  document.querySelectorAll('.cc-chip.active').forEach(function(chipEl) {
    chipEl.classList.remove('active');
  });
  /* 그룹 선택 표시 정리 */
  document.querySelectorAll('.group-inner').forEach(function(el) {
    el.classList.remove('grp-selected');
  });
  document.querySelectorAll('.grp-height-handle').forEach(function(el) {
    el.classList.remove('visible');
  });
  /* 이미지 편집 모드도 종료 */
  if (activeImgKey) exitImgEditMode();
  /* 헤더 선택 표시 정리 */
  ['hdr-top-slot','hdr-bot-slot'].forEach(function(id) {
    var slot = document.getElementById(id);
    if (slot) {
      var hel = slot.querySelector('.sheet-header-block');
      if (hel) { hel.classList.remove('selected'); hel.classList.remove('editing'); }
    }
  });
  /* 헤더 패널에서 복귀 시 공통 스타일 복원 */
  if (wasHeader) {
    restoreBlockPanelCommon();
    /* 헤더 선택 해제(바깥 클릭·Esc) → 헤더 패널 탭 유지, canvas 전환 없음 */
  } else {
    if (typeof selectedStickerIds !== 'undefined' && selectedStickerIds.length > 0) {
      switchNav('sticker');
    } else {
      showCanvasPanel();
    }
  }
  render();
}

/* ══════════════════════════════════════════
   캔버스 클릭 처리
══════════════════════════════════════════ */
/* Ctrl+B / Ctrl+I / Ctrl+U — 텍스트 편집 중 인라인 서식 단축키 */
document.addEventListener('keydown', function(e) {
  if (!(e.ctrlKey || e.metaKey)) return;
  /* Ctrl+Z — 실행 취소 (편집 중 아닐 때만 — 편집 중엔 브라우저 기본 동작 유지) */
  if (e.key.toLowerCase() === 'z' && !e.shiftKey && !isEditing) {
    e.preventDefault(); performUndo(); return;
  }
  /* Ctrl+Y / Ctrl+Shift+Z — 다시 실행 */
  if ((e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) && !isEditing) {
    e.preventDefault(); performRedo(); return;
  }
  /* Ctrl+G — 다중 선택 블록 그룹화 (편집 중 아닐 때만) */
  if (e.key.toLowerCase() === 'g' && !isEditing) {
    e.preventDefault();
    groupFromSelection();
    return;
  }
  /* Ctrl+D — 블록 복제 (편집 중 아닐 때 + 블록/다중 선택 중). 기존 Ctrl+C·Ctrl+V 2단계
     복사/붙여넣기를 단일 단축키로 대체 [V1-4]. Ctrl+V는 클립보드 이미지 붙여넣기 전용으로
     비움 [V1-1] — paste 이벤트에서 처리(아래). */
  if (e.key.toLowerCase() === 'd' && !isEditing) {
    var _ae = document.activeElement;
    if (_ae && (_ae.tagName === 'INPUT' || _ae.tagName === 'TEXTAREA')) return;
    /* 그룹이 통째로 선택된 상태(그룹 내 개별 편집 모드가 아님)면 그룹째 복제 —
       새 그룹으로 복제하고 원본 그룹은 그대로 유지(포토샵 폴더 복제식). */
    if (selectedGi != null && !_grpIndividualMode) {
      e.preventDefault();
      duplicateGroup(selectedGi);
      return;
    }
    if (!selKey && selKeys.length === 0) return;
    e.preventDefault();
    duplicateSelBlk();
    return;
  }
  /* Ctrl+B/I/U — 텍스트 편집 중 인라인 서식 */
  if (!isEditing) return;
  var keyMap = { b: 'bold', i: 'italic', u: 'underline' };
  var type = keyMap[e.key.toLowerCase()];
  if (!type) return;
  e.preventDefault();
  tfbToggle(type);
});

/* Ctrl+V(클립보드 이미지) → 스티커 [V1-1]
   웹에서 복사한 이미지·화면 캡처 등 시스템 클립보드의 이미지를 붙여넣으면 스티커로 캔버스에
   올라가고 라이브러리에도 저장됨. 붙여넣기 시 스티커 패널로 전환.
   · 블록 Ctrl+C/V는 폐지됐고 복제는 Ctrl+D라 Ctrl+V 충돌 없음.
   · 텍스트 편집 중/입력창 포커스 시엔 개입하지 않음(일반 텍스트 붙여넣기 유지). */
document.addEventListener('paste', function(e) {
  if (isEditing) return;
  var _ae = document.activeElement;
  if (_ae && (_ae.tagName === 'INPUT' || _ae.tagName === 'TEXTAREA' || _ae.isContentEditable)) return;
  var items = (e.clipboardData && e.clipboardData.items) ? e.clipboardData.items : null;
  if (!items) return;
  var imgFiles = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind === 'file' && items[i].type && items[i].type.indexOf('image/') === 0) {
      var f = items[i].getAsFile();
      if (f) imgFiles.push(f);
    }
  }
  if (imgFiles.length === 0) return;
  e.preventDefault();
  _pasteImageFilesAsStickers(imgFiles);
});

/* Escape — 편집 종료 / 이미지 편집 종료 / 블록 선택 해제 */
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Escape') return;
  if (isEditing) { commitTextEdit(); render(); return; }
  if (activeImgKey) { exitImgEditMode(); render(); document.getElementById('panel-block').classList.remove('active'); hideTxtFormatBar(); return; }
  if (activeHdrImgKind) { exitHeaderImgEditMode(); return; }
  if (selKey || selKeys.length > 0) { deselect(); return; }
});

/* Delete / Backspace — 선택 블록 삭제 / 그룹 삭제 [0705-14] */
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
  if (isEditing || editingKey || activeImgKey) return;
  var tgt = document.activeElement;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.contentEditable === 'true')) return;
  /* 그룹이 통째로 선택된 상태(그룹 내 개별 편집 모드가 아님)면 그룹째 삭제 — Ctrl+D 복제와 동일 분기 */
  if (selectedGi != null && !_grpIndividualMode) {
    e.preventDefault();
    deleteGroup(selectedGi);
    return;
  }
  if (!selKey || selKey === 'header') return;
  /* 잠긴 블록은 키보드 삭제 차단 */
  var _delKeys = selKeys.length > 1 ? selKeys.slice() : [selKey];
  if (_delKeys.some(function(k) { var b = getBlkByKey(k); return b && b.locked; })) return;
  e.preventDefault();
  saveHistory();
  var toDelete = _delKeys;
  blocks = blocks.filter(function(b) { return toDelete.indexOf(b.id) === -1; });
  selKey = null; selKeys = []; selectedGi = null; _grpIndividualMode = false;
  hideTxtFormatBar(); hideAlignToolbar(); hideGroupToolbar();
  render();
  showCanvasPanel();
});

/* Arrow keys — 선택 블록 이동 (1px / Shift: 10px)
   이미지/헤더 이미지 편집모드에서는 이미지 위치 미세 조정 [0705-1] */
document.addEventListener('keydown', function(e) {
  var dirs = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
  if (!dirs[e.key]) return;
  if (isEditing) return;
  var tgt = document.activeElement;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.contentEditable === 'true')) return;
  /* 이미지 블록 편집모드 — 드래그와 동일하게 imgTransform.x/y 이동 */
  if (activeImgKey) {
    var iblk = getBlkByKey(activeImgKey);
    if (iblk && iblk.imgTransform) {
      e.preventDefault();
      var istep = e.shiftKey ? 10 : 1;
      iblk.imgTransform.x += dirs[e.key][0] * istep;
      iblk.imgTransform.y += dirs[e.key][1] * istep;
      applyImgTransform(activeImgKey);
    }
    return;
  }
  /* 헤더 이미지 편집모드 — 동일 패턴 (편집 오버레이 힌트의 "방향키: 미세 조정") */
  if (activeHdrImgKind) {
    var ht = headerData.bannerImgTransform;
    if (ht) {
      e.preventDefault();
      var hstep = e.shiftKey ? 10 : 1;
      ht.x += dirs[e.key][0] * hstep;
      ht.y += dirs[e.key][1] * hstep;
      applyHeaderImgTransform(activeHdrImgKind);
    }
    return;
  }
  var targets = selKeys.length > 1 ? selKeys.slice() : (selKey && selKey !== 'header' ? [selKey] : []);
  if (!targets.length) return;
  e.preventDefault();
  var step = e.shiftKey ? 10 : 1;
  var d = dirs[e.key];
  targets.forEach(function(k) {
    var blk = getBlkByKey(k);
    if (!blk || blk.locked) return;
    blk.x += d[0] * step;
    blk.y += d[1] * step;
    var el = document.querySelector('.blk[data-key="' + k + '"]');
    if (el) { el.style.left = blk.x + 'px'; el.style.top = blk.y + 'px'; }
  });
  autoCanvasH();
});

/* ── 캔버스 빈 영역 우클릭 메뉴 ── */
function _removeCanvasCtxMenu() {
  var old = document.getElementById('canvas-ctx-menu');
  if (old) old.remove();
}

function _selectAllBlocks() {
  if (!blocks.length) return;
  selKey = null;
  selectedGi = null;
  selKeys = blocks.map(function(b) { return b.id; });
  render();
}

/* variant [0705-추가-6]: 'plain'(일반형) — 배경 투명·그림자 없음·테두리 없음·여백 0.
   팝업(_openBlkPopup)·우클릭 서브메뉴 두 진입점이 모두 이 함수를 공유 (생성 로직 단일화) */
function _addBlkOfType(type, snapX, snapY, variant) {
  var _side = 160;
  var newX, newY;
  if (snapX !== undefined && snapY !== undefined) {
    var _w = (type === 'item') ? 200 : _side;
    var _h = (type === 'item') ? 180 : _side;
    newX = Math.max(0, Math.round(snapX - _w / 2));
    newY = Math.max(0, Math.round(snapY - _h / 2));
  } else {
    var maxY = blocks.reduce(function(m, b) { return Math.max(m, b.y + b.h); }, 0);
    newX = Math.round((canvasW - _side) / 2);
    newY = maxY > 0 ? maxY + gaps.pad : gaps.pad;
  }
  var newBlk = { id: _nextBlkId(), x: newX, y: newY, w: _side, h: _side, groupId: null, type: type, radius: null, shadow: null, opacity: null, bgColor: null, stroke: globalVals.stroke || 0, tstroke: globalVals.tstroke || 0, tstrokeColor: '#ffffff' };
  if (type === 'txt') { newBlk.listMode = 'none'; newBlk.spans = [{ text: '' }]; }
  if (type === 'img') { newBlk.imgSrc = null; newBlk.imgTransform = { scale: 1, x: 0, y: 0 }; newBlk.blur = 0; newBlk.noise = 0; }
  if (type === 'colorchip') {
    /* textColor는 칩마다 박아두지 않음(자동대비 폐지, 2026-06-23) — 블록 단위
       기본 글자색(ccTextColor)을 따라가도록 미지정 상태로 둠(renderColorchipContent의
       chip.textColor || blk.ccTextColor 폴백) */
    newBlk.chips = [
      { id: 'cc0_' + Date.now(), color: '#2F4D9E', label: 'A', desc: '' },
      { id: 'cc1_' + Date.now(), color: '#5B7CE6', label: 'B', desc: '' },
      { id: 'cc2_' + Date.now(), color: '#7E9BEE', label: 'C', desc: '' }
    ];
    newBlk.ccTextColor = '#ffffff';
    newBlk.chipLayout = 'row'; newBlk.chipRadius = 0;
    newBlk.showSwatch = true; newBlk.showText = false;
    newBlk.opacity = 0; newBlk.shadow = 0;
    newBlk.h = _ccMinH(newBlk);
  }
  if (type === 'item') {
    newBlk.preset    = 'pm-chip';
    newBlk.ptColor   = '#5B7CE6';
    newBlk.direction = 'h';
    newBlk.divider   = false;
    newBlk.chipStyle = 'fill';
    newBlk.items     = _defaultItems();
    _applyItemSize(newBlk);
  }
  if (variant === 'plain') {
    /* 일반형: 배경 투명(opacity 0)·그림자 없음·테두리 없음·여백 0·라운딩 0
       (라운딩 0 = 여백 0 상태에서 콘텐츠 모서리가 둥근 모서리에 깎이는 것 방지 — 사용자 결정).
       블록 스타일 패널은 숨김 — 우클릭 "박스형으로 전환"으로만 박스형 복귀 */
    newBlk.plain   = true;
    newBlk.opacity = 0;
    newBlk.shadow  = 0;
    newBlk.stroke  = 0;
    newBlk.padV    = 0;
    newBlk.radius  = 0;
    if (type === 'item')      _applyItemSize(newBlk);   /* padV 0 반영 재계산 */
    if (type === 'colorchip') newBlk.h = _ccMinH(newBlk);
    /* txt: 선택 영역을 텍스트에 밀착 (_fitPlainTxtAll, canvas-render.js) —
       render 후 실측으로 즉시 재밀착되므로 초기 w/h는 임시값. 사용자가 핸들로 크기를
       조절하면 plainManual로 전환되어 사용자 비율 우선 (잘림 방지 하한만 유지) */
  }
  saveHistory();
  blocks.push(newBlk);
  render();
  selKey = newBlk.id;
  selKeys = [];
  showBlockPanel(type, null, newBlk);
}

/* ── 일반형 ↔ 박스형 전환 ([0705-추가-6] 후속, 사용자 결정: 우클릭 명시 전환) ── */
function convertBlkToBox(key) {
  var blk = getBlkByKey(key);
  if (!blk || blk.plain !== true) return;
  saveHistory();
  delete blk.plain;
  delete blk.plainManual;
  /* 박스형 생성 기본값(전역 설정을 따르는 상태)으로 리셋 — 컬러칩은 박스형 기본이
     투명 배경(opacity 0·shadow 0)이므로 타입별 기본값 그대로 */
  blk.radius  = null;
  blk.bgColor = null;
  blk.stroke  = globalVals.stroke || 0;
  blk.padV    = null;
  if (blk.type === 'colorchip') { blk.opacity = 0; blk.shadow = 0; }
  else { blk.opacity = null; blk.shadow = null; }
  /* 여백 부활로 콘텐츠가 깎이지 않게 크기 보정 — txt는 자동 패딩만큼 확장,
     colorchip/item은 DOM 실측 자동 확장 헬퍼 재사용 */
  if (blk.type === 'txt') {
    var _r0 = globalVals.radius;
    var _pad0 = _r0 >= 999 ? 40 : Math.max(8, Math.round(Math.min(_r0, 32) * 0.5 + 8));
    blk.w += _pad0 * 2;
    blk.h += _pad0 * 2;
  }
  render();
  if (blk.type === 'colorchip' && _ccAutoExpand(blk, blk.id)) render();
  if (blk.type === 'item' && _itemAutoExpand(blk, blk.id)) render();
  showBlockPanel(blk.type, null, blk);
}

function convertBlkToPlain(key) {
  var blk = getBlkByKey(key);
  if (!blk || blk.plain === true || blk.type === 'img') return;
  saveHistory();
  blk.plain   = true;
  blk.opacity = 0;
  blk.shadow  = 0;
  blk.stroke  = 0;
  blk.padV    = 0;
  blk.radius  = 0;
  /* 기존 블록의 크기·비율 유지 (사용자 크기 우선) — 자동 밀착으로 스냅하지 않음 */
  if (blk.type === 'txt') blk.plainManual = true;
  render();
  showBlockPanel(blk.type, null, blk);
}

function _showCanvasCtxMenu(e) {
  e.preventDefault();
  _removeCanvasCtxMenu();

  var menu = document.createElement('div');
  menu.className = 'ctx-menu';
  menu.id = 'canvas-ctx-menu';
  menu.style.position = 'fixed';
  menu.style.left = e.clientX + 'px';
  menu.style.top  = e.clientY + 'px';

  /* 우클릭 위치를 캔버스 좌표로 변환 — sheet-pad(position:relative)가 블록의 실제
     포지셔닝 기준점. 헤더가 있으면 canvas-stage보다 아래로 밀려 있어 canvas-stage
     기준으로 환산하면 우클릭 위치보다 아래에 블록이 생성됨 */
  var _stageEl = document.getElementById('sheet-pad');
  var _sr = _stageEl ? _stageEl.getBoundingClientRect() : { left: 0, top: 0 };
  var _snapX = (e.clientX - _sr.left) / _zoomLevel;
  var _snapY = (e.clientY - _sr.top)  / _zoomLevel;

  /* 블록 추가 (▸ 서브메뉴) */
  var addItem = document.createElement('div');
  addItem.className = 'ctx-menu-item ctx-has-sub';
  addItem.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.4"/><rect x="13" y="4" width="7" height="7" rx="1.4"/><rect x="4" y="13" width="7" height="7" rx="1.4"/><rect x="13" y="13" width="7" height="7" rx="1.4"/></svg>블록 추가<span class="ctx-arrow">▸</span>';
  /* 이 행은 :hover로 서브메뉴를 펼치는 용도일 뿐 — 클릭 시 버블링되어 전역 닫기
     리스너(mousedown)에 닿아 메뉴 전체가 닫히던 문제 방지 */
  addItem.addEventListener('mousedown', function(ev) { ev.stopPropagation(); });

  /* 서브메뉴 = 팝업과 동일한 3a 2열 패널 [0705-추가-6] (사용자 결정: 두 진입점 UI 통일) */
  var sub = document.createElement('div');
  sub.className = 'ctx-submenu ctx-submenu-3a';
  sub.appendChild(_buildBlkTypeMenu3a(function(type, variant) {
    _removeCanvasCtxMenu();
    _addBlkOfType(type, _snapX, _snapY, variant);
  }));

  addItem.appendChild(sub);
  menu.appendChild(addItem);

  /* 붙여넣기 (미구현 — disabled) */
  var pasteItem = document.createElement('div');
  pasteItem.className = 'ctx-menu-item disabled';
  pasteItem.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M15 9V6A1.5 1.5 0 0 0 13.5 4.5h-7A1.5 1.5 0 0 0 5 6v7A1.5 1.5 0 0 0 6.5 14.5H9"/></svg>붙여넣기';
  menu.appendChild(pasteItem);

  var div1 = document.createElement('div'); div1.className = 'ctx-menu-divider';
  menu.appendChild(div1);

  /* 전체 선택 */
  var selAllItem = document.createElement('div');
  selAllItem.className = 'ctx-menu-item';
  selAllItem.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8.344"/><path d="m9 11 3 3L22 4"/></svg>전체 선택';
  selAllItem.addEventListener('mousedown', function(ev) {
    ev.stopPropagation();
    _removeCanvasCtxMenu();
    _selectAllBlocks();
  });
  menu.appendChild(selAllItem);

  document.body.appendChild(menu);

  /* 외부 mousedown 시 제거 — 메뉴 항목 mousedown은 stopPropagation으로 차단됨 */
  setTimeout(function() {
    document.addEventListener('mousedown', _removeCanvasCtxMenu, { once: true });
  }, 0);
}

/* ── 우클릭 컨텍스트 메뉴 ── */
function _blkIdx(key) {
  for (var i = 0; i < blocks.length; i++) if (blocks[i].id === key) return i;
  return -1;
}

function blkBringForward(key) {
  var i = _blkIdx(key);
  if (i < 0 || i >= blocks.length - 1) return;
  var tmp = blocks[i]; blocks[i] = blocks[i + 1]; blocks[i + 1] = tmp;
  render();
}

function blkSendBackward(key) {
  var i = _blkIdx(key);
  if (i <= 0) return;
  var tmp = blocks[i]; blocks[i] = blocks[i - 1]; blocks[i - 1] = tmp;
  render();
}

function blkToggleLock(key) {
  var blk = getBlkByKey(key);
  if (!blk) return;
  blk.locked = !blk.locked;
  render();
}

function _removeCtxMenu() {
  var old = document.getElementById('blk-ctx-menu');
  if (old) old.remove();
}

function showCtxMenu(e, ctxGroupId) {
  e.preventDefault();
  _removeCtxMenu();

  /* 우클릭 대상 블록을 event.target에서 직접 결정 —
     mousedown(button!==0) 무시로 selKey가 미설정된 경우를 보완 */
  var _tgtBlkEl = e.target.closest ? e.target.closest('.blk[data-key]') : null;
  var _ctxKeyFromEvt = _tgtBlkEl ? _tgtBlkEl.dataset.key : null;
  /* 다중선택 멤버 위에서 우클릭한 경우는 보정 대상이 아님 — selKeys를 그대로 유지해야
     "새 그룹으로 묶기" 등 다중선택 메뉴가 비활성화되지 않음 */
  if (_ctxKeyFromEvt && _ctxKeyFromEvt !== selKey && selKeys.indexOf(_ctxKeyFromEvt) === -1) {
    selKey = _ctxKeyFromEvt;
    selKeys = [];
  }

  var menu = document.createElement('div');
  menu.className = 'ctx-menu';
  menu.id = 'blk-ctx-menu';

  /* "그룹 선택" — 우클릭한 블록이 그룹 멤버일 때 최상단에 표시 (여집합 0 대비 안전장치) */
  if (ctxGroupId) {
    var grpSelItem = document.createElement('div');
    grpSelItem.className = 'ctx-menu-item ctx-menu-item--accent';
    grpSelItem.textContent = '그룹 선택';
    grpSelItem.style.cssText = 'color:#2F4D9E;font-weight:700;background:#E7EDFC;border-radius:5px;margin:2px 4px;';
    grpSelItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation();
      _removeCtxMenu();
      _grpIndividualMode = false;
      selectedGi = ctxGroupId;
      var grpBlks2 = blocks.filter(function(b) { return b.groupId === ctxGroupId; });
      selKeys = grpBlks2.map(function(b) { return b.id; });
      selKey = null;
      hideTxtFormatBar();
      hideAlignToolbar();
      document.querySelectorAll('.blk').forEach(function(el) {
        el.classList.remove('selected');
        el.style.outline = '';
        el.style.outlineOffset = '';
      });
      document.getElementById('panel-block').classList.remove('active');
      hideTxtFormatBar();
      showGroupToolbar(ctxGroupId);
    });
    menu.appendChild(grpSelItem);
    var divGSel = document.createElement('div'); divGSel.className = 'ctx-menu-divider';
    menu.appendChild(divGSel);
  }

  var canGroup = selKeys.length > 1;
  /* 선택된 블록 전체가 같은 그룹인지 확인 */
  var activeGid = null;
  if (selectedGi && selKeys.length > 0) {
    var allSameGrp = selKeys.every(function(k) {
      var b = getBlkByKey(k); return b && b.groupId === selectedGi;
    });
    if (allSameGrp) activeGid = selectedGi;
  }

  /* 그룹 해제 (그룹 선택 상태일 때) */
  if (activeGid) {
    var ungroupItem = document.createElement('div');
    ungroupItem.className = 'ctx-menu-item';
    ungroupItem.textContent = '그룹 해제';
    ungroupItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation(); _removeCtxMenu(); ungroupBlocks(activeGid);
    });
    menu.appendChild(ungroupItem);
    var divG = document.createElement('div'); divG.className = 'ctx-menu-divider';
    menu.appendChild(divG);
  }

  /* 새 그룹으로 묶기 */
  var groupItem = document.createElement('div');
  groupItem.className = 'ctx-menu-item' + (canGroup ? '' : ' disabled');
  groupItem.innerHTML = '<span>새 그룹으로 묶기</span><span style="margin-left:auto;opacity:0.5;font-size:11px">Ctrl+G</span>';
  groupItem.addEventListener('mousedown', function(ev) {
    ev.stopPropagation(); /* 외부 mousedown 감지 차단 */
    _removeCtxMenu();
    groupFromSelection();
  });
  menu.appendChild(groupItem);

  /* 구분선 */
  var div1 = document.createElement('div');
  div1.className = 'ctx-menu-divider';
  menu.appendChild(div1);

  /* 앞으로/뒤로 — 단일 블록 선택일 때만 (_ctxKeyFromEvt 우선) */
  var _ctxKey = _ctxKeyFromEvt || (selKeys.length === 1 ? selKeys[0] : selKey);
  if (_ctxKey && selKeys.length <= 1) {
    var _ctxIdx = _blkIdx(_ctxKey);
    var fwdItem = document.createElement('div');
    fwdItem.className = 'ctx-menu-item' + (_ctxIdx < blocks.length - 1 ? '' : ' disabled');
    fwdItem.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" style="width:13px;height:13px;margin-right:6px;flex-shrink:0"><polyline points="8,3 13,8 8,13"/><line x1="3" y1="8" x2="13" y2="8"/></svg>앞으로 가져오기';
    fwdItem.style.display = 'flex'; fwdItem.style.alignItems = 'center';
    fwdItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation(); _removeCtxMenu(); blkBringForward(_ctxKey);
    });
    menu.appendChild(fwdItem);

    var bkdItem = document.createElement('div');
    bkdItem.className = 'ctx-menu-item' + (_ctxIdx > 0 ? '' : ' disabled');
    bkdItem.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" style="width:13px;height:13px;margin-right:6px;flex-shrink:0"><polyline points="8,3 3,8 8,13"/><line x1="3" y1="8" x2="13" y2="8"/></svg>뒤로 보내기';
    bkdItem.style.display = 'flex'; bkdItem.style.alignItems = 'center';
    bkdItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation(); _removeCtxMenu(); blkSendBackward(_ctxKey);
    });
    menu.appendChild(bkdItem);

    var divZ = document.createElement('div'); divZ.className = 'ctx-menu-divider';
    menu.appendChild(divZ);

    /* 잠금 / 잠금 해제 */
    var _ctxBlk = getBlkByKey(_ctxKey);
    var lockItem = document.createElement('div');
    lockItem.className = 'ctx-menu-item';
    if (_ctxBlk && _ctxBlk.locked) {
      lockItem.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" style="width:13px;height:13px;margin-right:6px;flex-shrink:0"><rect x="3" y="7.5" width="10" height="7" rx="1.5"/><path d="M5.5 7.5V5.5a2.5 2.5 0 015 0v2"/></svg>잠금 해제';
    } else {
      lockItem.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" style="width:13px;height:13px;margin-right:6px;flex-shrink:0"><rect x="3" y="7.5" width="10" height="7" rx="1.5"/><path d="M5.5 7.5V5.5a2.5 2.5 0 015 0"/></svg>잠금';
    }
    lockItem.style.display = 'flex'; lockItem.style.alignItems = 'center';
    lockItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation(); _removeCtxMenu(); blkToggleLock(_ctxKey);
    });
    menu.appendChild(lockItem);

    var divL = document.createElement('div'); divL.className = 'ctx-menu-divider';
    menu.appendChild(divL);
  }

  /* 일반형 ↔ 박스형 전환 (단일 블록, 이미지 제외 — [0705-추가-6] 후속) */
  var _cvKey = _ctxKey || selKey;
  var _cvBlk = (_cvKey && _cvKey !== 'header' && selKeys.length <= 1) ? getBlkByKey(_cvKey) : null;
  if (_cvBlk && _cvBlk.type !== 'img') {
    var cvItem = document.createElement('div');
    cvItem.className = 'ctx-menu-item';
    cvItem.textContent = _cvBlk.plain === true ? '박스형으로 전환' : '일반형으로 전환';
    cvItem.addEventListener('mousedown', (function(k, isPlain) { return function(ev) {
      ev.stopPropagation();
      _removeCtxMenu();
      if (isPlain) convertBlkToBox(k);
      else convertBlkToPlain(k);
    }; })(_cvKey, _cvBlk.plain === true));
    menu.appendChild(cvItem);
    var divCv = document.createElement('div'); divCv.className = 'ctx-menu-divider';
    menu.appendChild(divCv);
  }

  /* 블록 옵션 복사 / 붙여넣기 (단일 블록에만 표시 — 일반형은 스타일 개념이 없어 제외) */
  var _styleTargetKey = _ctxKey || selKey;
  var _styleTargetBlk = _styleTargetKey && _styleTargetKey !== 'header' ? getBlkByKey(_styleTargetKey) : null;
  if (_styleTargetKey && _styleTargetKey !== 'header' && selKeys.length <= 1 &&
      !(_styleTargetBlk && _styleTargetBlk.plain === true)) {
    var cpStyleItem = document.createElement('div');
    cpStyleItem.className = 'ctx-menu-item';
    cpStyleItem.textContent = '블록 옵션 복사';
    cpStyleItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation();
      _removeCtxMenu();
      var _sb = getBlkByKey(_styleTargetKey);
      if (_sb) {
        _blkStyleClipboard = {
          radius:  _sb.radius,
          shadow:  _sb.shadow,
          bgColor: _sb.bgColor,
          stroke:  _sb.stroke,
          opacity: _sb.opacity
        };
      }
    });
    menu.appendChild(cpStyleItem);

    var paStyleItem = document.createElement('div');
    paStyleItem.className = 'ctx-menu-item' + (_blkStyleClipboard ? '' : ' disabled');
    paStyleItem.textContent = '블록 옵션 붙여넣기';
    paStyleItem.addEventListener('mousedown', function(ev) {
      ev.stopPropagation();
      _removeCtxMenu();
      if (!_blkStyleClipboard) return;
      var _tb = getBlkByKey(_styleTargetKey);
      if (!_tb) return;
      saveHistory();
      _tb.radius  = _blkStyleClipboard.radius;
      _tb.shadow  = _blkStyleClipboard.shadow;
      _tb.bgColor = _blkStyleClipboard.bgColor;
      _tb.stroke  = _blkStyleClipboard.stroke;
      _tb.opacity = _blkStyleClipboard.opacity;
      render();
      var _pastedBlk = getBlkByKey(_styleTargetKey);
      if (_pastedBlk) showBlockPanel(_pastedBlk.type, null, _pastedBlk);
    });
    menu.appendChild(paStyleItem);

    var divStyle = document.createElement('div'); divStyle.className = 'ctx-menu-divider';
    menu.appendChild(divStyle);
  }

  /* 복제 */
  var dupItem = document.createElement('div');
  dupItem.className = 'ctx-menu-item';
  dupItem.innerHTML = '<span>' + (selKeys.length > 1 ? '선택 블록 복제' : '블록 복제') +
    '</span><span style="margin-left:auto;opacity:0.5;font-size:11px">Ctrl+D</span>';
  dupItem.addEventListener('mousedown', function(ev) {
    ev.stopPropagation();
    _removeCtxMenu();
    duplicateSelBlk();
  });
  menu.appendChild(dupItem);

  /* 삭제 */
  var delItem = document.createElement('div');
  delItem.className = 'ctx-menu-item';
  delItem.textContent = selKeys.length > 1 ? '선택 블록 삭제' : '블록 삭제';
  delItem.addEventListener('mousedown', function(ev) {
    ev.stopPropagation();
    _removeCtxMenu();
    deleteSelBlk();
  });
  menu.appendChild(delItem);

  /* 위치 결정 */
  document.body.appendChild(menu);
  var mx = e.clientX, my = e.clientY;
  var mw = menu.offsetWidth, mh = menu.offsetHeight;
  if (mx + mw > window.innerWidth)  mx = window.innerWidth  - mw - 8;
  if (my + mh > window.innerHeight) my = window.innerHeight - mh - 8;
  menu.style.left = mx + 'px';
  menu.style.top  = my + 'px';

  /* 외부 mousedown 시 제거 — 메뉴 항목 mousedown은 stopPropagation으로 차단됨 */
  setTimeout(function() {
    document.addEventListener('mousedown', _removeCtxMenu, { once: true });
  }, 0);
}

/* 블록 우클릭 이벤트 — canvas-area에서 위임 */
document.addEventListener('contextmenu', function(e) {
  var blkEl = e.target.closest('.blk');

  if (!blkEl) {
    _removeCtxMenu();
    if (e.target.closest('#canvas-area')) _showCanvasCtxMenu(e);
    return;
  }

  var key = blkEl.dataset.key;
  var _ctxBlkData = key ? getBlkByKey(key) : null;
  var _ctxGroupId = _ctxBlkData ? (_ctxBlkData.groupId || null) : null;

  /* 콘텐츠 우선: 우클릭도 개별 블록 선택 (그룹 상태는 항상 해제) */
  if (selectedGi && selectedGi !== _ctxGroupId) { selectedGi = null; hideGroupToolbar(); }
  var alreadySelected = key && selKey === key && selKeys.length <= 1;
  var alreadyInMulti  = key && selKeys.indexOf(key) !== -1 && selKeys.length > 1;
  if (key && !alreadySelected && !alreadyInMulti) {
    selKeys = [];
    selKey = key;
    document.querySelectorAll('.blk').forEach(function(el) {
      el.classList.remove('selected');
      el.style.outline = '';
      el.style.outlineOffset = '';
    });
    blkEl.classList.add('selected');
    blkEl.style.outline = '2.0px solid var(--accent)';
    blkEl.style.outlineOffset = '3px';
    blkEl.style.boxShadow = _blkSelBoxShadow(_ctxBlkData);
  }
  /* 우클릭으로 selKey가 바뀔 때 패널도 동기화 — 이전 블록의 패널이 남는 현상 방지
     다중선택 멤버 위에서 우클릭한 경우엔 패널 전환 생략(switchNav 내 outline 초기화 방지) */
  if (_ctxBlkData && !alreadyInMulti) {
    showBlockPanel(_ctxBlkData.type, null, _ctxBlkData);
    if (_ctxBlkData.type === 'txt') showTxtFormatBar(_ctxBlkData);
    else hideTxtFormatBar();
  }

  showCtxMenu(e, _ctxGroupId);
});

function handleCanvasClick(e) {
  /* 팬 동작 직후에는 클릭 이벤트 무시 */
  if (_isPanning) return;
  /* 마퀴 드래그 직후 뒤따르는 click이 방금 만든 선택을 곧바로 해제하지 않게 1회 무시 */
  if (_justFinishedMarquee) { _justFinishedMarquee = false; return; }
  var pop = document.getElementById('blk-popup');
  if (pop.classList.contains('show')) { pop.classList.remove('show'); return; }
  var tgt = e.target;
  if (tgt === document.getElementById('canvas-area') ||
      tgt === document.getElementById('canvas-stage') ||
      tgt === document.getElementById('canvas-inner') ||
      tgt === document.getElementById('sheet') ||
      tgt === document.getElementById('sheet-pad')) {
    /* 헤더 이미지 편집 모드 종료 */
    if (activeHdrImgKind) exitHeaderImgEditMode();
    /* 이미지(스티커) 선택도 함께 해제 */
    if (selectedStickerIds.length) deselectSticker();
    /* 그룹·블록 동시 선택 가능하므로 둘 다 해제 — 탭 자동전환 없이 패널만 닫음 */
    var _hadSel = !!(selKey || selKeys.length);
    if (selectedGi !== null) deselectGroup();
    if (_hadSel) deselect();
    else {
      /* 선택 없어도 block 패널은 닫아줌 */
      var _pb = document.getElementById('panel-block');
      if (_pb) _pb.classList.remove('active');
      hideTxtFormatBar();
    }
  }
}

/* ══════════════════════════════════════════
   캔버스 높이 자동 확장
══════════════════════════════════════════ */
function autoCanvasH() {
  var pad = document.getElementById('sheet-pad');
  if (!pad) return;
  /* 세션38 사양 전환: 콘텐츠에 의한 세로 자동 확장 제거 — 개체는 캔버스 크기에 영향을
     줄 수 없음(세로는 수치 입력으로만 변경, 넘치는 콘텐츠는 삐져나감 허용 — 사용자 (a) 확정).
     canvasH === 0은 "아직 계산 안 됨" 센티널(초기 로드·resetAll) — 이때만 콘텐츠 기준 1회 계산 */
  if (canvasH === 0) {
    var maxBottom = 0;
    blocks.forEach(function(blk) {
      var b = blk.y + blk.h;
      if (b > maxBottom) maxBottom = b;
    });
    canvasH = maxBottom + gaps.pad;
    if (typeof _syncCanvasSizeUI === 'function') _syncCanvasSizeUI();
  }
  pad.style.height = canvasH + 'px';
  /* F-17: canvasExtraTop = 시트 상단 확장 여백(px).
     round+top: canvas-stage를 위로 올리고 hdr-top-slot으로 보정 → 핸들이 화면에서 이동,
     배너+드롭쉐도우(pad.marginTop=-rov) 고정. pad.paddingTop 방식은 핸들이 안 움직임(canvas-stage
     기준 고정)이라 사용 안 함. basic/sns/no-header: pad.marginTop = canvasExtraTop (기존 모델) */
  var _effectiveTop = canvasExtraTop;
  var _topSlotEl = document.getElementById('hdr-top-slot');
  var _canvasInner = document.getElementById('canvas-inner');
  var _stageEl = document.getElementById('canvas-stage');
  if (_topSlotEl) _topSlotEl.style.marginTop = '';
  if (_canvasInner) _canvasInner.style.paddingTop = '';
  if (_stageEl) _stageEl.style.marginTop = '';
  pad.style.paddingTop = '';
  if (headerData && headerData.type === 'round' && headerPos === 'top') {
    var _rov = headerData.roundOverlap !== undefined ? headerData.roundOverlap : 24;
    _effectiveTop = -_rov;  /* pad.marginTop = -24 고정 (배너↔카드 겹침 유지) */
  }
  pad.style.marginTop = _effectiveTop + 'px';
  var stickerLayerEl = document.getElementById('sticker-layer');
  if (stickerLayerEl) {
    stickerLayerEl.style.top = _effectiveTop + 'px';
  }
  _applyStageTransform();
  _syncBgOverlayBounds();
  updateResizeHandles();
  updateSizeInfo();
}

function updateSizeInfo() {
  /* 너비: updateCanvasWidth()에서 동기화, 높이: 자동 계산
     패널 표시 UI 없음 — 스텝4 캔버스 핸들 연동 시 확장 예정 */
}

