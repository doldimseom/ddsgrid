/* slots-storage.js — 슬롯 저장·불러오기·JSON import/export·전체 초기화 */
/* ══════════════════════════════════════════
   슬롯 — 데이터 수집 / 복원
══════════════════════════════════════════ */
function collectData(includeImages) {
  /* blocks 딥카피 */
  var blkCopy = JSON.parse(JSON.stringify(blocks));
  /* 슬롯 저장 시 base64 imgSrc 제거 — localStorage 용량 초과 방지
     doExportNow() 등 JSON 내보내기 시에만 includeImages=true로 호출 */
  if (!includeImages) {
    blkCopy.forEach(function(b) { if (b.imgSrc) b.imgSrc = null; });
  }
  var hdrCopy = JSON.parse(JSON.stringify(headerData));
  if (!includeImages) {
    if (hdrCopy.bannerImgSrc) hdrCopy.bannerImgSrc = null;
  }
  /* 스티커 수집
     슬롯(includeImages=false): 용량 문제로 스티커 미포함(C-7: 텍스트 스티커 제거로
     슬롯에 저장 가능한 가벼운 스티커 타입이 없어짐 — 스티커 없이 저장하는 쪽으로 결정)
     JSON 내보내기(includeImages=true): 전체 포함 */
  var stickersCopy = includeImages ? JSON.parse(JSON.stringify(stickers || [])) : [];
  var stickerLibCopy = includeImages ? JSON.parse(JSON.stringify(stickerLibrary || [])) : [];
  return {
    nlv:           1, /* 개행 파서 버전 — 끝 \n 마이그레이션 분기용 ([0707-1] ②) */
    blocks:        blkCopy,
    canvasW:          canvasW,
    canvasH:          canvasH,
    canvasExtraTop:   canvasExtraTop,
    canvasExtraLeft:  canvasExtraLeft,
    headerPos:        headerPos,
    headerData:    hdrCopy,
    globalVals:    JSON.parse(JSON.stringify(globalVals)),
    gaps:          JSON.parse(JSON.stringify(gaps)),
    sheetBg:       sheetBg,
    sheetRadius:   sheetRadius,
    pngMargin:     pngMargin,
    pngBg:         pngBg,
    bgLayer:       JSON.parse(JSON.stringify(bgLayer)),
    stickers:      stickersCopy,
    stickerLibrary: stickerLibCopy,
    stickerOverflow: stickerOverflow,
    selectedStickerIds: selectedStickerIds ? selectedStickerIds.slice() : []
  };
}

function applyData(data) {
  if (!data) return;
  var _fromHistory = _isApplyingHistory; /* performUndo/Redo가 먼저 true로 설정한 경우 */
  _isApplyingHistory = true;
  /* 런타임 상태 초기화 (드래그 잔존·undo 월경 방지) */
  if (!_fromHistory) {
    /* 슬롯 로드 시만: undo 스택 초기화 + 줌 리셋 */
    undoStack = []; redoStack = [];
    resetCamera();
    _edited = false; /* 새 데이터 로드 = 깨끗한 상태 (방지턱 기준 리셋) */
  }
  blkDrag = null; cwDrag = null; chDrag = null;
  isEditing = false; editingKey = null;
  _stageML = null;
  _grpIndividualMode = false; selectedGi = null;
  snapEnabled = true;
  _isRendering = false;
  activeImgKey = null; activeHdrImgKind = null;

  /* ── blocks 로드 ── */
  if (data.blocks) {
    /* v13c 이전 데이터 호환 — spacer 타입 블록 자동 제거 */
    blocks = JSON.parse(JSON.stringify(data.blocks)).filter(function(b) { return b.type !== 'spacer'; });
    /* blk.id 최대값으로 카운터 동기화 */
    _blkIdCounter = 0;
    blocks.forEach(function(b) {
      var n = parseInt((b.id || '').replace('b_', '')) || 0;
      if (n > _blkIdCounter) _blkIdCounter = n;
    });
    /* blk.spans 마이그레이션 — blk.text만 있고 blk.spans 없는 구버전 블록 처리 */
    blocks.forEach(function(blk) {
      if (blk.type === 'txt' && !blk.spans) {
        blk.spans = [{ text: blk.text || '' }];
      }
      /* 끝 개행 마이그레이션 ([0707-1] ②) — 구 파서는 Enter n회를 \n n+1개로 저장
         (마지막 Enter의 DIV 경계 + placeholder BR 이중 카운트). 새 렌더는 끝 \n을
         placeholder <br>로 실체화하므로 구 데이터는 빈 줄이 1개 더 보이게 됨 →
         끝 \n 1개 제거로 구버전 화면과 동일하게 복원. nlv 플래그(collectData)가
         있는 새 데이터는 제외 (의도한 끝 빈 줄 = \n 1개를 지우면 안 됨) */
      if (!data.nlv && blk.type === 'txt') {
        if (blk.text && blk.text.charAt(blk.text.length - 1) === '\n') {
          blk.text = blk.text.slice(0, -1);
        }
        if (blk.spans && blk.spans.length) {
          var _lsp = blk.spans[blk.spans.length - 1];
          if (_lsp.text && _lsp.text.charAt(_lsp.text.length - 1) === '\n') {
            _lsp.text = _lsp.text.slice(0, -1);
            if (!_lsp.text && blk.spans.length > 1) blk.spans.pop();
          }
        }
      }
      if (blk.stroke === undefined || blk.stroke === null) blk.stroke = 0;
      if (blk.tstroke === undefined || blk.tstroke === null) blk.tstroke = 0;
      if (!blk.tstrokeColor) blk.tstrokeColor = '#ffffff';
      /* colorchip 구버전(pre-v09a) 저장 마이그레이션: chip.text → chip.label */
      if (blk.type === 'colorchip' && Array.isArray(blk.chips)) {
        blk.chips.forEach(function(c) {
          if (!c.label && c.text) c.label = c.text;
          if (c.desc === undefined) c.desc = '';
        });
      }
      /* 구버전 globalVals 기반 → 개별 blk 기반 마이그레이션: ccSizeScale/ccGapScale */
      if (blk.type === 'colorchip') {
        if (blk.ccSizeScale === undefined) blk.ccSizeScale = 100;
        if (blk.ccGapScale  === undefined) blk.ccGapScale  = 100;
      }
      /* 구버전 globalVals 기반 → 개별 blk 기반 마이그레이션: itemSizeScale/itemGapScale */
      if (blk.type === 'item') {
        if (blk.itemSizeScale === undefined) blk.itemSizeScale = 100;
        if (blk.itemGapScale  === undefined) blk.itemGapScale  = 100;
      }
      /* 그라디언트 pos 마이그레이션: gradOffset → gradStart.pos/gradEnd.pos */
      if (blk.type === 'img') {
        if (blk.gradStart && blk.gradStart.pos === undefined)
          blk.gradStart.pos = (blk.gradOffset !== undefined ? blk.gradOffset : 0);
        if (blk.gradEnd && blk.gradEnd.pos === undefined)
          blk.gradEnd.pos = 100;
        if (blk.blur  == null) blk.blur  = 0;
        if (blk.noise == null) blk.noise = 0;
      }
    });
  }

  /* canvasW 복원 (canvasH는 gaps 복원 이후 처리 — 구버전 canvasExtraBottom 마이그레이션에 gaps.pad 필요)
     canvas-stage DOM 동기화도 _setStageWidth가 같이 처리(render()는 pad만 업데이트하므로 필요) */
  if (data.canvasW !== undefined) {
    var _restoredCanvasW = typeof data.canvasW === 'number' ? data.canvasW : parseInt(data.canvasW) || 800;
    _setStageWidth(_restoredCanvasW, 'center');
  }
  _updateSliderUI('sl-canvas-w', canvasW);
  var _snCW = document.getElementById('sn-canvas-w'); if (_snCW) _snCW.value = canvasW;

  if (data.headerPos  !== undefined) {
    headerPos = data.headerPos;
    if (headerPos === 'bot') headerPos = 'top'; /* 구버전 최하단 → 최상단 마이그레이션 */
  }
  if (data.headerData) {
    var hd = JSON.parse(JSON.stringify(data.headerData));
    if (!hd.type) hd.type = 'basic';
    if (!hd.bannerH) hd.bannerH = 160;
    if (!hd.snsH && hd.type === 'sns') hd.snsH = hd.bannerH || 120;
    if (!hd.snsH) hd.snsH = 120;
    if (hd.bannerImgOn  === undefined) hd.bannerImgOn  = false;
    headerData = hd;
    /* 헤더 패널 UI 동기화 — 타입 버튼·섹션·슬라이더 (render()는 applyData 말미에서 일괄 처리) */
    (function() {
      var _t = headerData.type || 'basic';
      /* 타입 버튼 on/off */
      ['basic','sns','round'].forEach(function(t) {
        var btn = document.getElementById('hdr-type-' + t);
        if (btn) btn.classList.toggle('on', t === _t);
      });
      /* 타입별 옵션 섹션 표시/숨김 */
      var _sMap = { basic:'bp-hdr-basic-opts', sns:'bp-hdr-sns-opts', round:'bp-hdr-round-opts' };
      Object.keys(_sMap).forEach(function(t) {
        var el = document.getElementById(_sMap[t]);
        if (el) el.style.display = (t === _t) ? '' : 'none';
      });
      /* 슬라이더·스워치 값 동기화 */
      _updateSliderUI('bp-sl-banner-h', headerData.bannerH || 160);
      var _snBH = document.getElementById('bp-sn-banner-h'); if (_snBH) _snBH.value = headerData.bannerH || 160;
      if (_t === 'sns') {
        _updateSliderUI('bp-sl-sns-h', headerData.snsH || 120);
        var _snSH = document.getElementById('bp-sn-sns-h'); if (_snSH) _snSH.value = headerData.snsH || 120;
        _updateSliderUI('bp-sl-nav-h', headerData.navH || 32);
        var _snNH = document.getElementById('bp-sn-nav-h'); if (_snNH) _snNH.value = headerData.navH || 32;
        var _nBgSw = document.getElementById('bp-nav-bg-swatch'); if (_nBgSw) _nBgSw.style.background = headerData.navBgColor || '#ffffff';
        var _nBgLb = document.getElementById('bp-nav-bg-label'); if (_nBgLb) _nBgLb.value = (headerData.navBgColor || '#ffffff').toUpperCase();
        var _nFtSw = document.getElementById('bp-nav-font-swatch'); if (_nFtSw) _nFtSw.style.background = headerData.navFontColor || '#212121';
        var _nFtLb = document.getElementById('bp-nav-font-label'); if (_nFtLb) _nFtLb.value = (headerData.navFontColor || '#212121').toUpperCase();
      }
      if (_t === 'round') {
        _updateSliderUI('bp-sl-round-h', headerData.roundH || 120);
        var _snRH = document.getElementById('bp-sn-round-h'); if (_snRH) _snRH.value = headerData.roundH || 120;
        var _rov = headerData.roundOverlap !== undefined ? headerData.roundOverlap : 24;
        _updateSliderUI('bp-sl-round-overlap', _rov);
        var _snRO = document.getElementById('bp-sn-round-overlap'); if (_snRO) _snRO.value = _rov;
      }
      if (headerData.bannerBgColor) {
        var _bBgSw = document.getElementById('bp-banner-bg-swatch'); if (_bBgSw) _bBgSw.style.background = headerData.bannerBgColor;
        var _bBgLb = document.getElementById('bp-banner-bg-label'); if (_bBgLb) _bBgLb.value = headerData.bannerBgColor.toUpperCase();
      }
    })();
  }
  if (data.globalVals) {
    globalVals = JSON.parse(JSON.stringify(data.globalVals));
    _updateSliderUI('sl-radius', globalVals.radius); document.getElementById('sn-radius').value = globalVals.radius;
    _updateSliderUI('sl-shadow', globalVals.shadow);  document.getElementById('sn-shadow').value  = globalVals.shadow;
    var _stroke = globalVals.stroke || 0;
    _updateSliderUI('sl-stroke-adv', _stroke);
    var _snSA = document.getElementById('sn-stroke-adv'); if (_snSA) _snSA.value = _stroke;
    _setTileActive('canvas-stroke-tiles', _stroke);
    /* ccSizeScale/ccGapScale/itemSizeScale/itemGapScale는 globalVals에서 제거됨 — blk별로 관리 */
  }
  if (data.gaps) {
    gaps = JSON.parse(JSON.stringify(data.gaps));
    /* pad 슬라이더만 동기화 (col/blk/grp 제거) */
    _updateSliderUI('sl-pad', gaps.pad);
    var snPad = document.getElementById('sn-pad');
    if (snPad) snPad.value = gaps.pad;
  }
  /* canvasH 복원 — canvasW와 대칭되는 절대 높이값(0620_2: 자동 축소 방지 모델) */
  if (typeof data.canvasH === 'number') {
    canvasH = data.canvasH;
  } else {
    /* 구버전 데이터 마이그레이션: canvasExtraBottom(콘텐츠 기준 상대 여백) → canvasH(절대값).
       저장 당시 사용자가 늘려둔 높이가 그대로 보존되도록 그 시점 콘텐츠 높이 + 여백으로 환산 */
    var _migExtraBottom = (typeof data.canvasExtraBottom === 'number') ? data.canvasExtraBottom : 0;
    var _migMaxBottom = 0;
    (data.blocks || []).forEach(function(b) { var be = b.y + b.h; if (be > _migMaxBottom) _migMaxBottom = be; });
    canvasH = _migMaxBottom + gaps.pad + _migExtraBottom;
  }
  /* canvasExtraTop 복원 — F-17. 구버전 데이터(필드 없음)는 0 — 과거엔 상단 여백이 블록 y에
     이미 녹아있어 별도 마이그레이션이 필요 없음(canvasW와 동일 패턴) */
  canvasExtraTop = typeof data.canvasExtraTop === 'number' ? data.canvasExtraTop : 0;
  canvasExtraLeft = typeof data.canvasExtraLeft === 'number' ? data.canvasExtraLeft : 0;
  _syncCanvasLeft(); /* L95의 _setStageWidth('center')가 canvasExtraLeft=0으로 리셋했으므로 재반영 */
  if (typeof _syncCanvasSizeUI === 'function') _syncCanvasSizeUI(); /* 가로·세로 수치 입력 UI 동기화 (세션38) */
  if (data.sheetBg) {
    sheetBg = data.sheetBg;
    var sheetEl = document.getElementById('sheet');
    if (sheetEl) sheetEl.style.background = sheetBg;
    var bgPicker = document.querySelector('#panel-canvas input[type="color"][oninput*="updateCanvasBg"]');
    if (bgPicker) { bgPicker.value = sheetBg; var _cw=bgPicker.closest&&bgPicker.closest('.cw'); if(_cw)_cw.style.background=sheetBg; var _hx=document.getElementById('canvas-bg-hex'); if(_hx)_hx.value=sheetBg.toUpperCase(); }
  }
  if (data.sheetRadius !== undefined) { updateSheetRadiusAdv(data.sheetRadius); }
  if (data.pngMargin !== undefined) {
    pngMargin = data.pngMargin;
    var sw = document.getElementById('png-margin-sw');
    if (sw) sw.classList.toggle('on', pngMargin);
  }
  if (data.pngBg) {
    pngBg = data.pngBg;
    updatePngBg(pngBg);
    var picker = document.getElementById('png-bg-picker');
    if (picker) picker.value = pngBg;
  }
  if (data.bgLayer) {
    Object.assign(bgLayer, data.bgLayer);
    /* Object.assign은 data.bgLayer에 있는 키만 덮어쓰므로, 구버전 슬롯(blur/noise 필드 없음)을
       불러올 때 bgLayer.blur/noise 자체를 검사하면 직전 상태값이 그대로 남는다(병합 특성상
       undefined로 지워지지 않음) — 반드시 원본 data.bgLayer 쪽 필드 유무로 판단해야 함 */
    bgLayer.blur  = (data.bgLayer.blur  != null) ? data.bgLayer.blur  : 0;
    bgLayer.noise = (data.bgLayer.noise != null) ? data.bgLayer.noise : 0;
    if (bgLayer.imgSrc && bgLayer.imgMode === 'upload') {
      var _cacheImg = new Image();
      _cacheImg.onload = function() {
        bgLayer._imgNaturalW = _cacheImg.naturalWidth;
        bgLayer._imgNaturalH = _cacheImg.naturalHeight;
        applySheetBgLayer();
      };
      _cacheImg.src = bgLayer.imgSrc;
    }
    applySheetBgLayer();
    syncBgLayerPanel();
  }
  /* 스티커 복원 — 기존 DOM 전체 제거 후 재렌더 */
  (function() {
    var layer = document.getElementById('sticker-layer');
    if (layer) {
      var oldItems = layer.querySelectorAll('.sticker-item');
      oldItems.forEach(function(el) { el.remove(); });
    }
    selectedStickerIds = [];
    stickers       = [];
    stickerLibrary = [];
    stickerIdCounter    = 0;
    stickerLibIdCounter = 0;
    if (data.stickers && data.stickers.length) {
      data.stickers.forEach(function(s) {
        if (s.type === 'text') return; /* C-7: 텍스트 스티커 기능 제거 — 구버전 데이터 방어적 스킵 */
        stickers.push(JSON.parse(JSON.stringify(s)));
        if (s.id > stickerIdCounter) stickerIdCounter = s.id;
      });
      stickers.forEach(function(s) { if (s.type !== 'img' || s.content) renderSticker(s); });
    }
    /* selectedStickerIds 복원 — undo/redo 후 스티커 패널 유지 */
    if (data.selectedStickerIds && data.selectedStickerIds.length) {
      data.selectedStickerIds.forEach(function(id) {
        var found = stickers.find(function(s) { return s.id === id; });
        if (found && selectedStickerIds.indexOf(id) === -1) selectedStickerIds.push(id);
      });
      /* DOM 핸들 반영 — renderSticker 후 selectedStickerIds가 복원됐으므로 재동기화 */
      if (typeof _refreshStickerSelection === 'function') _refreshStickerSelection();
    }
    if (data.stickerLibrary && data.stickerLibrary.length) {
      data.stickerLibrary.forEach(function(lib) {
        stickerLibrary.push(JSON.parse(JSON.stringify(lib)));
        if (lib.libId > stickerLibIdCounter) stickerLibIdCounter = lib.libId;
      });
    }
    /* 항상 갱신 — 빈 라이브러리 프리셋(스티커 없는 프리셋)으로 바꿔도 라이브러리 패널이
       초기화되도록(과거엔 data에 항목이 있을 때만 렌더해 옛 업로드가 남았음) */
    renderStickerLibrary();
  })();
  /* stickerOverflow 복원 */
  stickerOverflow = typeof data.stickerOverflow === 'boolean' ? data.stickerOverflow : false;
  if (typeof syncStickerOverflowUI === 'function') syncStickerOverflowUI();
  /* canvasSizeLocked 복원 제거 (세션38) — 토글 폐지, 구 슬롯의 필드는 무시 */
  selKey = null;
  selKeys = [];
  if (typeof hideGroupToolbar === 'function') hideGroupToolbar();
  /* 탭 자동전환 없이 block 패널만 닫음 (프리셋 선택 시 현재 탭 유지) */
  var _pbEl = document.getElementById('panel-block');
  if (_pbEl) _pbEl.classList.remove('active');
  if (typeof hideTxtFormatBar === 'function') hideTxtFormatBar();
  /* 상단 floor 클램프 — 구 floor(예: getHeaderH 재정의 이전 -120)로 저장된 슬롯이
     로드 직후 시트 위로 삐져나간 채 렌더되는 것 방지 (세션36 ②, Phase 4 세션38).
     드래그 floor(main.js)·스티커 floor(stickers.js)와 동일 수식 — SYMMETRY_MAP 행 참조 */
  var _yFloorBlk = headerPos === 'top' ? -getHeaderH() : -canvasExtraTop;
  blocks.forEach(function(b) { if (b.y < _yFloorBlk) b.y = _yFloorBlk; });
  var _yFloorStk = (headerPos === 'top' && headerData && headerData.type === 'round')
    ? (headerData.roundOverlap !== undefined ? headerData.roundOverlap : 24)
    : -canvasExtraTop;
  stickers.forEach(function(s) {
    if (s.y < _yFloorStk) {
      s.y = _yFloorStk;
      var _sEl = document.getElementById('sticker-' + s.id);
      if (_sEl) _sEl.style.top = s.y + 'px';
    }
  });
  _pendingHistorySave = false;
  render();
  _isApplyingHistory = false;
}

/* ══════════════════════════════════════════
   슬롯 — localStorage 헬퍼
══════════════════════════════════════════ */

function loadSlots() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
}
function saveSlots(slots) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    return true;
  } catch (e) {
    showToast('저장 공간이 부족해 저장하지 못했습니다');
    return false;
  }
}
function formatDate(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  var mm  = String(d.getMonth() + 1).padStart(2, '0');
  var dd  = String(d.getDate()).padStart(2, '0');
  var hh  = String(d.getHours()).padStart(2, '0');
  var min = String(d.getMinutes()).padStart(2, '0');
  return mm + '/' + dd + ' ' + hh + ':' + min;
}

/* ══════════════════════════════════════════
   슬롯 — 모달 열기/닫기
══════════════════════════════════════════ */
function openSlotModal() {
  document.getElementById('slot-modal-backdrop').classList.add('open');
  renderSlotList();
}
function closeSlotModal() {
  document.getElementById('slot-modal-backdrop').classList.remove('open');
  hideSlotTooltip();
}
function handleBackdropClick(e) {
  if (e.target === document.getElementById('slot-modal-backdrop')) closeSlotModal();
}

/* ══════════════════════════════════════════
   슬롯 — 툴팁
══════════════════════════════════════════ */
function showSlotTooltip(btn) {
  var tip = btn.getAttribute('data-tip');
  if (!tip) return;
  var el = document.getElementById('slot-tooltip');
  if (!el) return;
  var rect = btn.getBoundingClientRect();
  el.textContent = tip;
  el.style.opacity = '0';
  el.style.display = 'block';
  var tw = el.offsetWidth;
  el.style.left = (rect.left + rect.width / 2 - tw / 2) + 'px';
  el.style.top  = (rect.top - el.offsetHeight - 5) + 'px';
  el.style.opacity = '1';
}
function hideSlotTooltip() {
  var el = document.getElementById('slot-tooltip');
  if (el) el.style.opacity = '0';
}

/* ══════════════════════════════════════════
   슬롯 — 이름 변경
══════════════════════════════════════════ */
function renameSlot(i, newName) {
  var slots = loadSlots();
  if (!slots[i]) return;
  slots[i].name = newName.trim() || ('슬롯 ' + (i + 1));
  saveSlots(slots);
}

/* ══════════════════════════════════════════
   슬롯 — 목록 렌더링
══════════════════════════════════════════ */
function renderSlotList() {
  var slots = loadSlots();
  var list  = document.getElementById('slot-list');
  list.innerHTML = '';
  for (var i = 0; i < 5; i++) {
    var slot    = slots[i];
    var hasData = !!(slot && slot.data);
    var name    = (slot && slot.name) ? slot.name : ('슬롯 ' + (i + 1));
    var date    = formatDate(slot ? slot.savedAt : null);
    var item    = document.createElement('div');
    item.className = 'slot' + (hasData ? ' active' : '');

    if (!hasData) {
      item.innerHTML =
        '<div class="slot-num">' + (i + 1) + '</div>' +
        '<div class="slot-text-wrap">' +
          '<span class="slot-empty">비어있음</span>' +
        '</div>' +
        '<button class="slot-save-chip" onclick="saveToSlot(' + i + ')">저장</button>';
    } else {
      item.innerHTML =
        '<div class="slot-num">' + (i + 1) + '</div>' +
        '<div class="slot-text-wrap">' +
          '<div class="slot-name-row">' +
            '<input class="slot-name-input" type="text" value="' + name.replace(/"/g, '&quot;') + '" placeholder="슬롯 ' + (i + 1) + '"' +
              ' onchange="renameSlot(' + i + ', this.value)" onclick="event.stopPropagation()">' +
            '<span class="slot-date">' + date + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="slot-icon-group">' +
          '<button class="slot-icon-btn" data-tip="덮어쓰기"' +
            ' onmouseenter="showSlotTooltip(this)" onmouseleave="hideSlotTooltip()"' +
            ' onclick="overwriteSlot(' + i + ')">' +
            '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M3 10V13h10v-3"/><path d="M8 3v8M5 6l3-3 3 3"/>' +
            '</svg>' +
          '</button>' +
          '<button class="slot-icon-btn" data-tip="불러오기"' +
            ' onmouseenter="showSlotTooltip(this)" onmouseleave="hideSlotTooltip()"' +
            ' onclick="loadFromSlot(' + i + ')">' +
            '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M3 6V3h10v3"/><path d="M8 5v8M5 10l3 3 3-3"/>' +
            '</svg>' +
          '</button>' +
          '<div class="slot-icon-divider"></div>' +
          '<button class="slot-icon-btn danger" data-tip="삭제"' +
            ' onmouseenter="showSlotTooltip(this)" onmouseleave="hideSlotTooltip()"' +
            ' onclick="deleteSlot(' + i + ')">' +
            '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M3 4h10M6 4V3h4v1M5 4v8a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V4"/>' +
              '<line x1="7" y1="7" x2="7" y2="10"/><line x1="9" y1="7" x2="9" y2="10"/>' +
            '</svg>' +
          '</button>' +
        '</div>';
    }
    list.appendChild(item);
  }

  /* 푸터 힌트 갱신 */
  var filledCount = 0;
  var latestAt    = '';
  for (var j = 0; j < 5; j++) {
    if (slots[j] && slots[j].data) {
      filledCount++;
      if (!latestAt || (slots[j].savedAt && slots[j].savedAt > latestAt)) latestAt = slots[j].savedAt;
    }
  }
  var hintEl = document.getElementById('slot-footer-hint');
  if (hintEl) {
    hintEl.textContent = filledCount === 0
      ? '저장된 슬롯 없음'
      : '슬롯 ' + filledCount + '개 · 마지막 저장 ' + formatDate(latestAt);
  }
}

/* ══════════════════════════════════════════
   슬롯 — 저장 / 덮어쓰기 / 불러오기 / 삭제
══════════════════════════════════════════ */
function saveToSlot(i) {
  var list   = document.getElementById('slot-list');
  var items  = list.querySelectorAll('.slot');
  var input  = items[i] ? items[i].querySelector('.slot-name-input') : null;
  var name   = input ? input.value.trim() : '';
  var slots  = loadSlots();
  slots[i] = {
    name:    name || ('슬롯 ' + (i + 1)),
    data:    collectData(),
    savedAt: new Date().toISOString()
  };
  if (saveSlots(slots)) {
    _edited = false; /* 저장 완료 = 작업 보존됨 (방지턱 기준 리셋) */
    renderSlotList();
    showToast('슬롯 ' + (i + 1) + '에 저장했습니다');
  }
}

function overwriteSlot(i) {
  if (!confirm('슬롯 ' + (i + 1) + '에 현재 내용을 덮어씁니다. 계속할까요?')) return;
  var list   = document.getElementById('slot-list');
  var items  = list.querySelectorAll('.slot');
  var input  = items[i] ? items[i].querySelector('.slot-name-input') : null;
  var name   = input ? input.value.trim() : '';
  var slots  = loadSlots();
  var prev   = slots[i] || {};
  slots[i] = {
    name:    name || prev.name || ('슬롯 ' + (i + 1)),
    data:    collectData(),
    savedAt: new Date().toISOString()
  };
  if (saveSlots(slots)) {
    _edited = false; /* 저장 완료 = 작업 보존됨 (방지턱 기준 리셋) */
    renderSlotList();
    showToast('슬롯 ' + (i + 1) + '을 덮어썼습니다');
  }
}

function loadFromSlot(i) {
  var slots = loadSlots();
  if (!slots[i] || !slots[i].data) return;
  if (!confirm('슬롯 ' + (i + 1) + '을 불러올까요?\n현재 작업 내용이 덮어씌워집니다.')) return;
  applyData(slots[i].data);
  resetCamera();
  document.fonts.ready.then(function() { render(); });
  closeSlotModal();
  showToast('슬롯 ' + (i + 1) + '을 불러왔습니다');
}

function deleteSlot(i) {
  var slots = loadSlots();
  var name  = (slots[i] && slots[i].name) ? slots[i].name : ('슬롯 ' + (i + 1));
  document.getElementById('delete-title').textContent = '"' + name + '" 슬롯을 삭제할까요?';
  document.getElementById('delete-backdrop').classList.add('open');
  document.getElementById('delete-confirm-btn').onclick = function() {
    delete slots[i];
    if (saveSlots(slots)) {
      closeDeleteModal();
      renderSlotList();
      showToast('"' + name + '" 삭제됨');
    }
  };
}

function closeDeleteModal() {
  document.getElementById('delete-backdrop').classList.remove('open');
}

/* ══════════════════════════════════════════
   슬롯 — JSON 내보내기 / 불러오기
══════════════════════════════════════════ */
function makeGridFileName(i) {
  var today = new Date();
  var date  = today.getFullYear().toString().slice(2)
    + String(today.getMonth() + 1).padStart(2, '0')
    + String(today.getDate()).padStart(2, '0');
  return date + '_grid_slot' + (i + 1) + '.json';
}

function doExportNow() {
  var data    = collectData(true);
  var fileName = makeGridFileName(0).replace(/slot\d+/, 'current');
  var payload  = {
    gridmaker: true,
    exportedAt: new Date().toISOString(),
    slots: { 0: { name: '현재 작업', data: data, savedAt: new Date().toISOString() } }
  };
  triggerDownload(fileName, payload);
  showToast(fileName + ' 저장됨');
}

function triggerDownload(fileName, data) {
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement('a');
  a.href = url; a.download = fileName; a.click();
  URL.revokeObjectURL(url);
}


function openImportModal() {
  _importedSlots = null;
  var fi = document.getElementById('json-file-input');
  fi.value = '';
  fi.click();
}

function closeImportModal() {
  document.getElementById('import-backdrop').classList.remove('open');
  document.getElementById('json-file-input').value = '';
  _importedSlots = null;
}

function handleImportBackdrop(e) {
  if (e.target === document.getElementById('import-backdrop')) closeImportModal();
}

function handleJsonFile(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    try {
      var parsed = JSON.parse(ev.target.result);
      if (!parsed.gridmaker || !parsed.slots) {
        showToast('DDSGrid JSON 파일이 아닙니다');
        return;
      }
      _importedSlots = parsed.slots;
      var keys = Object.keys(parsed.slots).filter(function(k) { return !!parsed.slots[k]; });
      if (keys.length === 0) {
        showToast('저장된 슬롯이 없습니다');
        return;
      }
      /* 슬롯 1개 → 즉시 적용, 여러 개 → 선택 모달 */
      if (keys.length === 1) {
        var srcIdx = parseInt(keys[0]);
        var slot   = parsed.slots[keys[0]];
        applyData(slot.data);
        resetCamera();
        document.fonts.ready.then(function() { render(); });
        closeSlotModal();
        showToast('"' + (slot.name || '슬롯' + (srcIdx + 1)) + '" 불러오기 완료');
      } else {
        renderImportPicks(parsed.slots);
        document.getElementById('import-file-area').innerHTML =
          '<div style="display:flex;align-items:center;gap:8px;background:#EEF1FD;border-radius:6px;padding:8px 10px;margin-bottom:8px;">' +
            '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#5B7CE6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M9 2H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6z"/>' +
              '<path d="M9 2v4h4"/>' +
            '</svg>' +
            '<span style="font-size:11px;font-weight:700;color:#5B7CE6;font-family:sans-serif;word-break:break-all;">' + file.name + '</span>' +
          '</div>';
        document.getElementById('import-section-slots').style.display = 'block';
        document.getElementById('import-backdrop').classList.add('open');
      }
    } catch(err) {
      showToast('올바른 JSON 파일이 아닙니다');
    }
  };
  reader.readAsText(file);
}

function renderImportPicks(slots) {
  var pickList     = document.getElementById('import-pick-list');
  var currentSlots = loadSlots();
  pickList.innerHTML = '';
  var keys = Object.keys(slots).filter(function(k) { return !!slots[k]; });
  if (keys.length === 0) {
    pickList.innerHTML = '<p style="font-size:11px;color:var(--label-color);padding:8px 0;">저장된 슬롯이 없습니다.</p>';
    return;
  }
  keys.forEach(function(k) {
    var slot   = slots[k];
    var srcIdx = parseInt(k);
    var name   = slot.name || ('슬롯 ' + (srcIdx + 1));
    var date   = slot.savedAt ? formatDate(slot.savedAt) : '';
    var row    = document.createElement('div');
    row.className = 'import-pick-row';
    var options = '';
    for (var j = 0; j < 5; j++) {
      var targetSlot = currentSlots[j];
      var label = targetSlot
        ? '슬롯 ' + (j + 1) + ' · ' + (targetSlot.name || ('슬롯' + (j + 1))) + ' (덮어쓰기)'
        : '슬롯 ' + (j + 1) + ' (빈 슬롯)';
      var selected = j === srcIdx ? ' selected' : '';
      options += '<option value="' + j + '"' + selected + '>' + label + '</option>';
    }
    row.innerHTML =
      '<div class="pick-src-wrap">' +
        '<div class="pick-src-name">' + name + '</div>' +
        '<div class="pick-src-date">' + date + ' 저장</div>' +
      '</div>' +
      '<span style="font-size:11px;color:var(--label-color);flex-shrink:0;">→</span>' +
      '<select class="pick-select" onchange="onPickChange(this)">' + options + '</select>';
    pickList.appendChild(row);
  });
  checkImportWarn();
}

function onPickChange(sel) {
  var currentSlots = loadSlots();
  var targetIdx    = parseInt(sel.value);
  var hasExisting  = !!currentSlots[targetIdx];
  sel.className = 'pick-select' + (hasExisting ? ' warn' : '');
  checkImportWarn();
}

function checkImportWarn() {
  var selects = document.querySelectorAll('.pick-select');
  var hasWarn = false;
  selects.forEach(function(s) { if (s.classList.contains('warn')) hasWarn = true; });
  var banner = document.getElementById('import-warn-banner');
  if (hasWarn) banner.classList.add('show');
  else banner.classList.remove('show');
}

function doImport() {
  if (!_importedSlots) return;
  var slots    = loadSlots();
  var selects  = document.querySelectorAll('.pick-select');
  var srcKeys  = Object.keys(_importedSlots).filter(function(k) { return !!_importedSlots[k]; });
  var lastSlot = null;
  srcKeys.forEach(function(k, idx) {
    var sel = selects[idx];
    if (!sel) return;
    var targetIdx  = parseInt(sel.value);
    var slotToSave = JSON.parse(JSON.stringify(_importedSlots[k]));
    /* 이미지 데이터 제거 후 슬롯에 저장 (JSON 내보내기에만 포함) */
    if (slotToSave.data && slotToSave.data.blocks) {
      slotToSave.data.blocks.forEach(function(b) { if (b.imgSrc) b.imgSrc = null; });
    }
    /* 슬롯은 용량 문제로 스티커 미포함 */
    if (slotToSave.data) slotToSave.data.stickers = [];
    if (slotToSave.data) slotToSave.data.stickerLibrary = [];
    slots[targetIdx] = slotToSave;
    lastSlot = _importedSlots[k];
  });
  saveSlots(slots);
  closeImportModal();
  closeSlotModal();
  if (lastSlot && lastSlot.data) {
    applyData(lastSlot.data);
    resetCamera();
    document.fonts.ready.then(function() { render(); });
  }
  showToast('불러오기 완료');
}

/* ══════════════════════════════════════════
   리셋
══════════════════════════════════════════ */
function resetAll() {
  if (!confirm('모든 내용을 초기화할까요?')) return;
  /* 전체 초기화 = 자유 캔버스(e2) 프리셋으로 전환 (세션53 — 구버전 4블록 수동 생성 코드 폐기).
     applyData가 런타임 상태·블록·헤더·캔버스·배경·스티커(라이브러리 포함)를 일괄 초기화한다.
     프리셋 카드 선택 표시도 자유 캔버스로 이동. */
  ['guide','o1','o2','j2','e2'].forEach(function(p) {
    var _c = document.getElementById('preset-' + p);
    if (_c) _c.classList.toggle('selected', p === 'e2');
  });
  _blkIdCounter = 0;
  applyData(PRESET_DATA.e2);
  showCanvasPanel();
  showToast('초기화했습니다');
}
