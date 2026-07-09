/* panel-header.js — 블록 추가 팝업·헤더 패널·showBlockPanel 디스패처 */
/* ══════════════════════════════════════════
   블록 추가 팝업
══════════════════════════════════════════ */
function showBlkPopup(anchorEl) {
  popupTarget = { anchorEl: anchorEl };
  _openBlkPopup(anchorEl);
}

/* ── 3a 2열 블록 타입 메뉴 (팝업·우클릭 서브메뉴 공용) [0705-추가-6] ──
   확정 시안: design_brief/design_handoff_styled_none — 팝업 안 3a(박스형/일반형 2열).
   사용자 후속 결정: 우클릭 서브메뉴도 README 안 A가 아닌 동일 3a UI로 통일.
   박스형 = 실선/채움 아이콘, 일반형 = 점선(dasharray 3 2) + #9E9E9E */
var _BLK_MENU_ICONS = {
  box: {
    img:       '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#616161" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
    txt:       '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#616161" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
    colorchip: '<svg width="15" height="15" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="10" height="10" rx="2.5" fill="#B4B4B4"/><rect x="10.5" y="10.5" width="10" height="10" rx="2.5" fill="#3F3F3F"/></svg>',
    item:      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#616161" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/></svg>'
  },
  plain: {
    txt:       '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9E9E9E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
    colorchip: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9E9E9E" stroke-width="2" stroke-dasharray="3 2"><rect x="3.5" y="3.5" width="10" height="10" rx="2.5"/><rect x="10.5" y="10.5" width="10" height="10" rx="2.5"/></svg>',
    item:      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9E9E9E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/></svg>'
  }
};

/* onPick(type, variant) — 행 mousedown 시 호출 (ctx 메뉴의 전역 닫기 리스너보다 먼저 처리) */
function _buildBlkTypeMenu3a(onPick) {
  var wrap = document.createElement('div');
  wrap.className = 'btm3a';
  var LABELS = { img: '이미지', txt: '텍스트', colorchip: '컬러칩', item: '항목' };
  function makeCol(title, isPlain, typeList) {
    var col = document.createElement('div');
    col.className = 'btm3a-col';
    var hd = document.createElement('div');
    hd.className = 'btm3a-hd' + (isPlain ? ' plain' : '');
    hd.textContent = title;
    col.appendChild(hd);
    typeList.forEach(function(type) {
      var row = document.createElement('div');
      row.className = 'btm3a-row';
      row.innerHTML = _BLK_MENU_ICONS[isPlain ? 'plain' : 'box'][type] + '<span>' + LABELS[type] + '</span>';
      row.addEventListener('mousedown', function(ev) {
        ev.stopPropagation();
        ev.preventDefault();
        onPick(type, isPlain ? 'plain' : undefined);
      });
      col.appendChild(row);
    });
    return col;
  }
  wrap.appendChild(makeCol('박스형', false, ['img', 'txt', 'colorchip', 'item']));
  var div = document.createElement('div');
  div.className = 'btm3a-div';
  wrap.appendChild(div);
  wrap.appendChild(makeCol('일반형', true, ['txt', 'colorchip', 'item']));
  return wrap;
}

function _openBlkPopup(anchorEl) {
  var pop = document.getElementById('blk-popup');
  pop.innerHTML = '';
  pop.appendChild(_buildBlkTypeMenu3a(function(type, variant) {
    pop.classList.remove('show');
    /* 생성 로직은 우클릭 메뉴와 동일하게 _addBlkOfType 공유 (중복 구현 제거) */
    _addBlkOfType(type, undefined, undefined, variant);
  }));
  var rect = anchorEl.getBoundingClientRect();
  pop.style.top  = (rect.bottom + 4) + 'px';
  pop.style.left = rect.left + 'px';
  pop.classList.add('show');
  var pr = pop.getBoundingClientRect();
  var vw = window.innerWidth;
  var vh = window.innerHeight;
  var top  = rect.bottom + 4;
  var left = rect.left;
  if (pr.right > vw - 8) left = vw - pr.width - 8;
  if (left < 8) left = 8;
  if (pr.bottom > vh - 8) top = rect.top - pr.height - 4;
  if (top < 8) top = 8;
  pop.style.top  = top + 'px';
  pop.style.left = left + 'px';
}

/* ══════════════════════════════════════════
   패널 전환
══════════════════════════════════════════ */
/* 헤더 패널 닫을 때 공통 스타일 섹션 복원 */
function restoreBlockPanelCommon() {
  /* 공통 그룹 복원 */
  var grpCommon = document.getElementById('bp-common-grp');
  if (grpCommon) grpCommon.style.display = '';
  var padvRow = document.getElementById('bp-padv-row');
  if (padvRow) padvRow.style.display = '';
  /* action-dock 복원 */
  var actionDock = document.getElementById('bp-action-dock');
  if (actionDock) actionDock.style.display = '';
  var actionDivider = document.getElementById('bp-action-divider');
  if (actionDivider) actionDivider.style.display = '';
}

/* headerData 속성 동기화 */
function syncHeaderProp(prop, val) {
  if (!_pendingHistorySave) { saveHistory(); _pendingHistorySave = true; }
  var type = headerData.type || 'basic';

  /* ── 헬퍼 ── */
  var syncSlider = function(slId, snId, v) {
    _updateSliderUI(slId, v);
    var sn = document.getElementById(snId); if (sn) sn.value = v;
  };
  var syncSwatch = function(swId, lbId, color) {
    var sw = document.getElementById(swId); if (sw) sw.style.background = color;
    var lb = document.getElementById(lbId); if (lb) { if (lb.tagName === 'INPUT') lb.value = color.toUpperCase(); else lb.textContent = color.toUpperCase(); }
  };
  var syncGradSwatch = function(swId, lbId, color) {
    var sw = document.getElementById(swId);
    if (sw) sw.style.background = bannerGradient(color);
    var lb = document.getElementById(lbId); if (lb) { if (lb.tagName === 'INPUT') lb.value = color.toUpperCase(); else lb.textContent = color.toUpperCase(); }
  };

  /* ── basic 고유 ── */
  if (prop === 'bannerH') {
    val = Math.min(300, Math.max(20, parseInt(val) || 160));
    headerData.bannerH = val;
    syncSlider('bp-sl-banner-h', 'bp-sn-banner-h', val);

  /* ── SNS 고유 ── */
  } else if (prop === 'snsH') {
    val = Math.min(240, Math.max(60, parseInt(val) || 120));
    headerData.snsH = val;
    syncSlider('bp-sl-sns-h', 'bp-sn-sns-h', val);
  } else if (prop === 'navH') {
    val = Math.min(56, Math.max(24, parseInt(val) || 32));
    headerData.navH = val;
    syncSlider('bp-sl-nav-h', 'bp-sn-nav-h', val);
  } else if (prop === 'navBgColor') {
    headerData.navBgColor = val;
    syncSwatch('bp-nav-bg-swatch', 'bp-nav-bg-label', val);
  } else if (prop === 'navFontColor') {
    headerData.navFontColor = val;
    syncSwatch('bp-nav-font-swatch', 'bp-nav-font-label', val);
  } else if (prop === 'navText') {
    headerData.navText = val;

  /* ── 라운드 고유 ── */
  } else if (prop === 'roundH') {
    val = Math.min(300, Math.max(40, parseInt(val) || 120));
    headerData.roundH = val;
    syncSlider('bp-sl-round-h', 'bp-sn-round-h', val);
    render();
    return;
  } else if (prop === 'roundOverlap') {
    var _ov = parseInt(val, 10); val = Math.min(60, Math.max(0, isNaN(_ov) ? 24 : _ov));
    headerData.roundOverlap = val;
    syncSlider('bp-sl-round-overlap', 'bp-sn-round-overlap', val);
    render();
    return;

  /* ── 공통: 배경색 ── */
  } else if (prop === 'bannerBgColor') {
    headerData.bannerBgColor = val;
    syncSwatch('bp-banner-bg-swatch', 'bp-banner-bg-label', val);
    /* 프리뷰 배너 배경 실시간 갱신 */
    var slot = headerPos === 'top'
      ? document.getElementById('hdr-top-slot')
      : document.getElementById('hdr-bot-slot');
    if (slot) {
      var bannerEl = slot.querySelector('.sheet-header-banner');
      if (bannerEl) bannerEl.style.background = bannerGradient(val);
    }

  /* ── 공통: 이미지 토글 ── */
  } else if (prop === 'bannerImgOn') {
    headerData.bannerImgOn = !!val;
    var sw = document.getElementById('bp-banner-img-sw');
    if (sw) sw.classList.toggle('on', !!val);
    var panel = document.getElementById('bp-hdr-img-opts');
    if (panel) panel.style.display = val ? '' : 'none';
  }

  /* ── 헤더 DOM 즉시 패치 (render() 없이 부분 갱신) ── */
  var slot = headerPos === 'top'
    ? document.getElementById('hdr-top-slot')
    : document.getElementById('hdr-bot-slot');
  if (!slot) { render(); return; }

  if (type === 'basic') {
    var bannerEl = slot.querySelector('.sheet-header-banner');
    if (bannerEl) bannerEl.style.height = headerData.bannerH + 'px';

  } else if (type === 'sns') {
    var navbar = slot.querySelector('.sns-navbar');
    if (navbar) {
      navbar.style.height     = headerData.navH + 'px';
      navbar.style.background = headerData.navBgColor   || '#ffffff';
      navbar.style.color      = headerData.navFontColor || '#212121';
      navbar.textContent      = headerData.navText      || '← BACK';
    }
    var bannerEl = slot.querySelector('.sheet-header-banner');
    if (bannerEl) bannerEl.style.height = headerData.snsH + 'px';

  } else if (type === 'round') {
    /* round는 겹침 구조상 render()가 필요 */
    render();
    return;
  }

  render();
}

/* ── 헤더 타입 전환 ── */
function switchHeaderType(type) {
  /* 헤더 이미지 편집 모드 중이면 먼저 종료 — render() 차단 해소 */
  if (activeHdrImgKind) exitHeaderImgEditMode();
  headerData.type = type;
  /* 타입 선택 버튼 on 갱신 */
  ['basic','sns','round'].forEach(function(t) {
    var btn = document.getElementById('hdr-type-' + t);
    if (btn) btn.classList.toggle('on', t === type);
  });
  /* 타입별 섹션 표시/숨김 */
  var typeMap = { basic: 'bp-hdr-basic-opts', sns: 'bp-hdr-sns-opts', round: 'bp-hdr-round-opts' };
  Object.keys(typeMap).forEach(function(t) {
    var el = document.getElementById(typeMap[t]);
    if (el) el.style.display = (t === type) ? '' : 'none';
  });
  render();
}

/* ── 헤더 이미지 트랜스폼 DOM 반영 ── */
function applyHeaderImgTransform(kind) {
  var slot = headerPos === 'top'
    ? document.getElementById('hdr-top-slot')
    : document.getElementById('hdr-bot-slot');
  if (!slot) return;
  var container = slot.querySelector('.sheet-header-banner');
  if (!container) return;
  var imgEl = container.querySelector('.hdr-img-el');
  if (!imgEl) return;
  var t = headerData.bannerImgTransform || { scale: 1, x: 0, y: 0 };
  imgEl.style.transform = 'translate(calc(-50% + ' + t.x + 'px), calc(-50% + ' + t.y + 'px)) scale(' + t.scale + ')';
}

/* ── 헤더 이미지 초기 트랜스폼 — contain 방식 (블록 initImgTransform과 동일) ── */
function initHeaderImgTransform(kind, containerEl) {
  var imgEl = containerEl.querySelector('.hdr-img-el');
  if (!imgEl) return;
  var cw = containerEl.offsetWidth;
  var ch = containerEl.offsetHeight;
  var iw = imgEl.naturalWidth  || imgEl.width  || 1;
  var ih = imgEl.naturalHeight || imgEl.height || 1;
  if (!cw || !ch || !iw || !ih) return;
  /* cover 기준(긴 변으로 맞춤) × 0.85 — 약간 작게 시작 */
  var scale = Math.max(cw / iw, ch / ih) * 0.4;
  var t = { scale: scale, x: 0, y: 0 };
  headerData.bannerImgTransform = t;
  applyHeaderImgTransform(kind);
}

/* ── 헤더 이미지 편집 모드 진입 (블록 enterImgEditMode 동일 구조) ── */

function enterHeaderImgEditMode(kind, containerEl) {
  /* 기존 편집 모드 종료 */
  if (activeHdrImgKind) exitHeaderImgEditMode();
  /* 블록 이미지 편집 모드도 종료 */
  if (activeImgKey) exitImgEditMode();
  activeHdrImgKind = kind;

  /* 편집 모드 진입 시 플로팅 툴바 제거 (힌트와 겹침 방지) */
  var hdrEl = containerEl.closest('.sheet-header-banner');
  if (hdrEl) {
    var ftb = hdrEl.querySelector('.hdr-float-toolbar');
    if (ftb) ftb.remove();
  }

  /* 기존 오버레이 재사용 */
  var overlay = containerEl.querySelector('.img-edit-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'img-edit-overlay';

    /* SVG 그라디언트 테두리 */
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'march-border');
    var defs   = document.createElementNS(svgNS, 'defs');
    var grad   = document.createElementNS(svgNS, 'linearGradient');
    var gradId = 'mg-hdr-' + kind;
    grad.setAttribute('id', gradId);
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1','0'); grad.setAttribute('y1','0');
    grad.setAttribute('x2','0'); grad.setAttribute('y2','0');
    [{ offset:'0%', color:'#6B5FD0' },{ offset:'50%', color:'#d4cffa' },{ offset:'100%', color:'#6B5FD0' }].forEach(function(s) {
      var stop = document.createElementNS(svgNS, 'stop');
      stop.setAttribute('offset', s.offset);
      stop.setAttribute('stop-color', s.color);
      grad.appendChild(stop);
    });
    defs.appendChild(grad); svg.appendChild(defs);

    var rectBg = document.createElementNS(svgNS, 'rect');
    rectBg.setAttribute('class','mg-rect-bg'); rectBg.setAttribute('fill','none');
    rectBg.setAttribute('stroke','url(#' + gradId + ')'); rectBg.setAttribute('stroke-width','4'); rectBg.setAttribute('stroke-opacity','0.12');
    svg.appendChild(rectBg);
    var rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('class','mg-rect'); rect.setAttribute('fill','none');
    rect.setAttribute('stroke','url(#' + gradId + ')'); rect.setAttribute('stroke-width','1.5');
    svg.appendChild(rect);
    overlay.appendChild(svg);

    /* 힌트 */
    var hint = document.createElement('div');
    hint.className = 'img-edit-hint';
    hint.textContent = '드래그: 위치  ·  휠: 확대/축소  ·  방향키: 미세 조정';
    overlay.appendChild(hint);

    /* 툴바 */
    var toolbar = document.createElement('div');
    toolbar.className = 'img-edit-toolbar';
    var mkBtn = function(label, fn) {
      var b = document.createElement('button');
      b.className = 'img-edit-btn'; b.textContent = label;
      b.onclick = function(e) { e.stopPropagation(); fn(); };
      return b;
    };
    toolbar.appendChild(mkBtn('↺ 리셋', function() { resetHeaderImgTransform(kind, containerEl); }));
    toolbar.appendChild(mkBtn('↑ 변경', function() { triggerHeaderImgUpload(kind); }));
    toolbar.appendChild(mkBtn('✓ 완료', function() { exitHeaderImgEditMode(); }));
    overlay.appendChild(toolbar);

    /* rAF 그라디언트 회전 */
    var rafId = null;
    function updateBorder() {
      var W = containerEl.offsetWidth;
      var H = containerEl.offsetHeight;
      svg.setAttribute('width', W); svg.setAttribute('height', H);
      [rect, rectBg].forEach(function(r) {
        r.setAttribute('x', 1); r.setAttribute('y', 1);
        r.setAttribute('width', W - 2); r.setAttribute('height', H - 2);
        r.setAttribute('rx', 0); r.setAttribute('ry', 0);
      });
      var perimeter = 2 * (W + H);
      var angle = ((performance.now() / 8) % 360) * Math.PI / 180;
      var cx = W / 2, cy = H / 2, dist = perimeter / 2;
      grad.setAttribute('x1', cx + Math.cos(angle) * dist);
      grad.setAttribute('y1', cy + Math.sin(angle) * dist);
      grad.setAttribute('x2', cx - Math.cos(angle) * dist);
      grad.setAttribute('y2', cy - Math.sin(angle) * dist);
      rafId = requestAnimationFrame(updateBorder);
    }
    overlay._startRaf = function() { if (!rafId) updateBorder(); };
    overlay._stopRaf  = function() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } };

    /* 드래그 */
    var dragging = false, startX = 0, startY = 0, startTX = 0, startTY = 0, didDrag = false;
    overlay.addEventListener('mousedown', function(e) {
      if (e.button !== 0) return; /* 휠클릭(1)/우클릭(2) 차단 */
      if (e.target.closest('.img-edit-toolbar')) return;
      dragging = true; didDrag = false;
      startX = e.clientX; startY = e.clientY;
      var t = headerData.bannerImgTransform;
      startTX = t ? t.x : 0; startTY = t ? t.y : 0;
      e.preventDefault();
    });
    window.addEventListener('mousemove', function(e) {
      if (!dragging || activeHdrImgKind !== kind) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) didDrag = true;
      var t = headerData.bannerImgTransform;
      if (!t) return;
      t.x = startTX + dx; t.y = startTY + dy;
      applyHeaderImgTransform(kind);
    });
    window.addEventListener('mouseup', function() { dragging = false; });
    overlay.addEventListener('click', function(e) {
      if (didDrag) { didDrag = false; e.stopPropagation(); }
    }, true);

    /* 휠 줌 */
    overlay.addEventListener('wheel', function(e) {
      e.preventDefault();
      var t = headerData.bannerImgTransform;
      if (!t) return;
      var delta = e.deltaY > 0 ? -0.05 : 0.05;
      t.scale = Math.max(0.1, Math.min(10, t.scale + delta));
      applyHeaderImgTransform(kind);
    }, { passive: false });

    containerEl.appendChild(overlay);
  }

  overlay.classList.add('active');
  overlay._startRaf && overlay._startRaf();
}

/* 헤더 이미지 편집 모드 종료 */
function exitHeaderImgEditMode() {
  if (!activeHdrImgKind) return;
  var slot = headerPos === 'top'
    ? document.getElementById('hdr-top-slot')
    : document.getElementById('hdr-bot-slot');
  if (slot) {
    /* 오버레이 비활성화 */
    var container = slot.querySelector('.sheet-header-banner');
    if (container) {
      var overlay = container.querySelector('.img-edit-overlay');
      if (overlay) { overlay.classList.remove('active'); overlay._stopRaf && overlay._stopRaf(); }
    }
    /* 플로팅 툴바 제거 — 다시 보려면 단일 클릭 */
    var hdrEl = slot.querySelector('.sheet-header-banner');
    if (hdrEl) {
      var ftb = hdrEl.querySelector('.hdr-float-toolbar');
      if (ftb) ftb.remove();
    }
  }
  activeHdrImgKind = null;
}

/* 헤더 이미지 트랜스폼 리셋 */
function resetHeaderImgTransform(kind, containerEl) {
  var t = { scale: 1, x: 0, y: 0 };
  headerData.bannerImgTransform = t;
  applyHeaderImgTransform(kind);
}

/* 헤더 이미지 변경 업로드 트리거 */
/* 배너 이미지 데이터URL 적용 — 파일 선택·드래그앤드롭 공용 ([0705-추가-1]) */
function _applyHeaderBannerDataURL(dataURL, kind) {
  /* 편집 모드 중이면 먼저 해제 — render() 차단 해소 */
  if (activeHdrImgKind) exitHeaderImgEditMode();

  headerData.bannerImgSrc = dataURL;
  headerData.bannerImgTransform = { scale: 1, x: 0, y: 0 };
  headerData.bannerImgOn = true;
  /* 패널 토글 버튼 on 상태 갱신 */
  var imgSw = document.getElementById('bp-banner-img-sw');
  if (imgSw) imgSw.classList.add('on');
  var imgOpts = document.getElementById('bp-hdr-img-opts');
  if (imgOpts) imgOpts.style.display = '';
  updateHdrImgThumb();
  render();
  /* 업로드 직후 contain 기준 scale 초기화 → 편집 모드 자동 재진입 */
  requestAnimationFrame(function() {
    var slot = headerPos === 'top'
      ? document.getElementById('hdr-top-slot')
      : document.getElementById('hdr-bot-slot');
    var container = slot ? slot.querySelector('.sheet-header-banner') : null;
    if (container) {
      initHeaderImgTransform(kind, container);
      enterHeaderImgEditMode(kind, container);
    }
  });
}

function triggerHeaderImgUpload(kind) {
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
  inp.onchange = function() {
    var file = inp.files[0];
    if (!file) { document.body.removeChild(inp); return; }
    var reader = new FileReader();
    reader.onload = function(ev) { _applyHeaderBannerDataURL(ev.target.result, kind); };
    reader.readAsDataURL(file);
    document.body.removeChild(inp);
  };
  document.body.appendChild(inp);
  inp.click();
}

function showBlockPanel(type, label, blk) {
  /* 다른 블록 선택 시 이미지(스티커) 선택 해제 — 패널·핸들 동시 노출 방지(상시 활성화 후에도 상호배제는 유지) */
  if (selectedStickerIds.length) deselectSticker();
  /* 다중 선택 상태이면 캔버스 패널로 복귀 */
  if (selKeys.length > 1) {
    showCanvasPanel();
    return;
  }
  /* 헤더 전용 패널에서 복귀할 경우 공통 스타일 섹션 복원 */
  restoreBlockPanelCommon();
  /* 현재 활성 nav 탭 기억 (블록 닫을 때 복귀용) */
  var activeBtn = document.querySelector('.float-tab.active');
  if (activeBtn) showCanvasPanel._lastNav = activeBtn.id.replace('nb-','');
  /* 모든 nav 뷰 비활성화 */
  ['panel-preset','panel-canvas','panel-header-nav','panel-bg','panel-sticker','panel-tools'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.classList.remove('active');
  });
  document.getElementById('panel-block').classList.add('active');
  var labels  = { img: '이미지 블록', txt: '텍스트 블록', colorchip: '컬러칩 블록', item: '항목 블록', header: '헤더 블록' };
  var chipMap = { img: 'IMG', txt: 'TXT', colorchip: 'CLR', item: 'ITM', header: 'HDR' };

  /* ── ctx.fill 헤더 갱신 ── */
  var ctxThumb = document.getElementById('bp-ctx-thumb');
  var ctxName  = document.getElementById('bp-ctx-name');
  if (ctxThumb) ctxThumb.textContent = chipMap[type] || 'BLK';
  if (ctxName)  ctxName.textContent  = label || labels[type] || '블록';

  var isText      = type === 'txt';
  var isImg       = type === 'img';
  var isColorchip = type === 'colorchip';
  var isItem      = type === 'item';
  document.getElementById('bp-img-opts').style.display       = isImg        ? '' : 'none';
  document.getElementById('bp-txt-opts').style.display       = isText       ? '' : 'none';
  document.getElementById('bp-colorchip-opts').style.display = isColorchip  ? '' : 'none';
  document.getElementById('bp-item-opts').style.display      = isItem       ? '' : 'none';
  /* colorchip / item — padV 미지원 → 숨김, 패널 데이터 로드 */
  if (isColorchip || isItem) {
    var padvRowCC = document.getElementById('bp-padv-row');
    if (padvRowCC) padvRowCC.style.display = 'none';
    var padvAutoRowCC = document.getElementById('bp-padv-auto-row');
    if (padvAutoRowCC) padvAutoRowCC.style.display = 'none';
    if (isColorchip && blk) renderColorchipPanel(blk);
    if (isItem && blk) showItemPanel(blk);
  }
  /* img 블록은 패딩 미지원 — padV 슬라이더 숨김 */
  if (isImg) {
    var padvRowImg = document.getElementById('bp-padv-row');
    if (padvRowImg) padvRowImg.style.display = 'none';
    var padvAutoRowImg = document.getElementById('bp-padv-auto-row');
    if (padvAutoRowImg) padvAutoRowImg.style.display = 'none';
    /* 업로드박스 섬네일 상태 갱신 */
    _refreshImgUploadBox(blk);
    /* 오버레이 패널 값 로드 */
    _loadImgOverlayPanel(blk);
  }
  if (isText) {
    document.getElementById('bp-txt-type-lbl').textContent = labels[type];
  }
  /* 블록 현재값을 패널에 로드 (null이면 전역값 표시) */
  if (blk) {
    /* 블록 설정 — 기본(전역 유지)/커스텀 토글 동기화 */
    var isCustomStyle  = _blkHasCustomStyle(blk);
    var styleModeDefBtn = document.getElementById('bp-style-mode-default');
    var styleModeCusBtn = document.getElementById('bp-style-mode-custom');
    if (styleModeDefBtn) styleModeDefBtn.classList.toggle('on', !isCustomStyle);
    if (styleModeCusBtn) styleModeCusBtn.classList.toggle('on', isCustomStyle);
    var bpCommonGrpEl = document.getElementById('bp-common-grp');
    if (bpCommonGrpEl) bpCommonGrpEl.style.display = isCustomStyle ? '' : 'none';
    var bpAdvEl = document.getElementById('bp-adv');
    if (bpAdvEl) bpAdvEl.style.display = isCustomStyle ? '' : 'none';
    /* 일반형(plain) 블록 — 블록 스타일 UI 전체 숨김 ([0705-추가-6] 후속, 사용자 결정):
       배경·그림자·라운딩 등은 투명 블록에서 무의미. 우클릭 "박스형으로 전환" 시
       plain 플래그가 해제되며 이 섹션들이 다시 나타남 */
    var _isPlainBlk = blk.plain === true;
    var _plainHideSecs = ['bp-style-mode-sec', 'bp-quick-tiles-sec'];
    _plainHideSecs.forEach(function(id) {
      var sec = document.getElementById(id);
      if (sec) sec.style.display = _isPlainBlk ? 'none' : '';
    });
    if (_isPlainBlk) {
      if (bpCommonGrpEl) bpCommonGrpEl.style.display = 'none';
      if (bpAdvEl) bpAdvEl.style.display = 'none';
    }
    /* 타일/세그 일괄 갱신 */
    _refreshBpTiles(blk);
    var rv  = (blk.radius  !== null && blk.radius  !== undefined) ? blk.radius  : globalVals.radius;
    var sv  = (blk.shadow  !== null && blk.shadow  !== undefined) ? blk.shadow  : globalVals.shadow;
    var opv = (blk.opacity !== null && blk.opacity !== undefined) ? blk.opacity : 100;
    var strk  = blk.stroke  || 0;
    ['bp-sl-radius','bp-sn-radius'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=rv; });
    ['bp-sl-shadow','bp-sn-shadow'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=sv; });
    ['bp-sl-stroke','bp-sn-stroke'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=strk; });
    _updateSliderUI('bp-sl-stroke', strk);
    ['bp-sl-opacity','bp-sn-opacity'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=opv; });
    var bgEl = document.getElementById('bp-bg-color');
    var bgVal = (blk.bgColor !== null && blk.bgColor !== undefined) ? blk.bgColor : globalVals.bgColor;
    if (bgEl) bgEl.value = bgVal;
    var bgSw = document.getElementById('bp-color-swatch');
    if (bgSw) bgSw.style.background = bgVal;
    var bgHex2 = document.getElementById('bp-color-hexedit');
    if (bgHex2) bgHex2.value = bgVal.toUpperCase();
    var strokeColorEl = document.getElementById('bp-stroke-color');
    var strokeColorVal = blk.strokeColor || '#1C1C20';
    if (strokeColorEl) strokeColorEl.value = strokeColorVal;
    var strokeSw = document.getElementById('bp-stroke-color-swatch');
    if (strokeSw) strokeSw.style.background = strokeColorVal;
    var strokeHex = document.getElementById('bp-stroke-color-hexedit');
    if (strokeHex) strokeHex.value = strokeColorVal.toUpperCase();
    /* padV 슬라이더 로드 — null이면 라운딩 연동 자동값 표시, 자동 버튼 숨김 */
    var padVautoRow = document.getElementById('bp-padv-auto-row');
    var padVIsAuto = (blk.padV === null || blk.padV === undefined);
    var padVDisplay = padVIsAuto
      ? (rv >= 999 ? 40 : Math.max(8, Math.round(Math.min(rv, 32) * 0.5 + 8)))
      : blk.padV;
    ['bp-sl-padv','bp-sn-padv'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=padVDisplay; });
    if (padVautoRow) padVautoRow.style.display = padVIsAuto ? 'none' : '';
    /* 텍스트 스타일 로드 */
    if (type === 'txt') {
      var fsEl  = document.getElementById('bp-font-size');
      var alEl  = document.getElementById('bp-align');
      var ffEl  = document.getElementById('bp-font-family');
      var fcEl  = document.getElementById('bp-font-color');
      var fcSwEl = document.getElementById('bp-font-color-swatch');
      var fcLbEl = document.getElementById('bp-font-color-label');
      var fs = blk.fontSize   || 12;
      var al = blk.textAlign  || 'left';
      var ff = blk.fontFamily || globalVals.font || 'Pretendard';
      var fc = blk.fontColor  || globalVals.fontColor || '#212121';
      if (fsEl)  fsEl.value = fs;
      if (alEl)  alEl.value = al;
      if (ffEl)  ffEl.value = ff;
      if (fcEl)  fcEl.value = fc;
      if (fcSwEl) fcSwEl.style.background = fc;
      if (fcLbEl) fcLbEl.textContent = fc.toUpperCase();
      /* 목록 형식 버튼 로드 */
      var lm = blk.listMode || 'none';
      ['none','bullet-circle','bullet-check','bullet-tri','bullet-arrow','bullet-diamond','numbered'].forEach(function(m) {
        var btn = document.getElementById('bp-lm-' + m);
        if (btn) btn.classList.toggle('on', m === lm);
        var tbtn = document.getElementById('tfb-lm-' + m);
        if (tbtn) tbtn.classList.toggle('on', m === lm);
      });
      _updateSliderUI('bp-txt-sl-lh', blk.lineHeight || 1.6);
    }
  }
}

