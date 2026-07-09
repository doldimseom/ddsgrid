/* guide.js — 사용 가이드 시스템 (투어·? 드로어) */
/* ══════════════════════════════════════════
   GUIDE: 사용 가이드 시스템
   투어 가이드 / ? 드로어
   localStorage: gm_tour_seen
   ※ 탭 힌트 배너(GM_HINTS)는 세션54에서 폐지 — 사용자 결정(2026-07-09).
══════════════════════════════════════════ */

/* ── 패널(탭) 한 줄 설명 — 단일 출처 (세션54) ──
   투어 스텝3 카드 · ? 드로어 목록이 이 배열을 공유한다. index.html 각 패널 헤더의
   부제도 같은 문구를 쓰므로, 여기를 고치면 index.html panel-head 부제도 함께 고칠 것.
   (사용자 지시 2026-07-09: 세 곳이 동일 내용이므로 일괄 수정) */
var GM_PANELS = [
  ['캔버스', '캔버스 사이즈 조절 및 블록 전체 컨트롤'],
  ['스티커', '이미지 자유배치 기능'],
  ['배경지', '모눈종이 기본제공, 이미지 삽입 및 타일링'],
  ['헤더',   '헤더 영역 추가'],
  ['프리셋', '기본 프리셋 불러오기'],
  ['도구',   '저장/불러오기, 버그제보, 기타 편의기능']
];

/* ── 투어 스텝 (v2 개편, 세션51 / 문구 개정 세션54) ──
   kind: 'intro'(환영·중앙·카운트밖) / 'step'(안내·글로우 링·카운트) — done은 별도 화면.
   스텝은 3개(캔버스·블록추가·패널). 패널 스텝은 탭 바 영역(#float-tabs)을 통째로
   하이라이트하고 6개 탭의 한 줄 설명(panels)을 카드에 나열 — "어디에 뭐가 있는지" 안내. */
var GM_TOUR_STEPS = [
  {
    kind: 'intro',
    /* 🪨는 카드 상단 브랜드 심볼 SVG(.gm-tour-intro-art)로 승격 — 제목에서는 제거 (세션55) */
    title: 'DDS GRID',
    desc: 'OC 외관표를 간단하게 만드는 캔버스 웹입니다.'
  },
  {
    kind: 'step', target: '#sheet', placement: 'left',
    title: '캔버스',
    desc: '캔버스에 블록과 스티커를 추가할 수 있습니다.\n휠 조작으로 확대/축소를 하고, 휠 드래그로 화면을 이동할 수 있습니다.'
  },
  {
    kind: 'step', target: '#btn-add-blk', placement: 'bottom-left',
    title: '블록 추가',
    desc: '블록 추가 버튼 또는 캔버스 우클릭으로\n블록을 추가할 수 있습니다.'
  },
  {
    kind: 'step', target: '#float-tabs', placement: 'bottom',
    title: '패널',
    desc: '좌측 탭으로 각종 옵션을 커스텀합니다.',
    panels: GM_PANELS
  }
];

/* ── 단축키 그룹 ── */
var GM_SHORTCUTS = [
  { group: '편집 일반', items: [
    ['Ctrl+Z', '실행 취소'],
    ['Ctrl+Y / Ctrl+Shift+Z', '다시 실행'],
    ['Esc', '편집 종료 / 선택 해제'],
    ['Del / Backspace', '선택 블록 삭제']
  ]},
  { group: '블록 이동', items: [
    ['방향키', '선택 블록 1px 이동'],
    ['Shift + 방향키', '선택 블록 10px 이동']
  ]},
  /* [0705-1] ui-nav.js 방향키 핸들러가 activeImgKey·activeHdrImgKind에서 분기 */
  { group: '이미지 편집 (이미지 더블클릭)', items: [
    ['방향키', '블록 안 이미지 1px 이동'],
    ['Shift + 방향키', '블록 안 이미지 10px 이동'],
    ['휠 스크롤', '블록 안 이미지 확대/축소']
  ]},
  { group: '다중 선택 & 그룹', items: [
    ['Shift + 클릭', '다중 선택 추가/제거'],
    ['Ctrl+G', '선택 블록 그룹화']
  ]},
  { group: '복제 & 붙여넣기', items: [
    ['Ctrl+D', '선택 블록 복제'],
    ['Ctrl+V', '클립보드 이미지를 스티커로 붙여넣기']
  ]},
  { group: '텍스트 서식 (편집 중)', items: [
    ['Ctrl+B', '굵게'],
    ['Ctrl+I', '기울임꼴'],
    ['Ctrl+U', '밑줄']
  ]},
  /* main.js wheel 핸들러: 맨휠도 줌(ctrlKey는 트랙패드 핀치 가속 경로).
     팬은 Space+좌클릭 또는 미들클릭(휠 버튼) 드래그 — 세션54 실코드 대조로 보강 */
  { group: '캔버스', items: [
    ['휠 스크롤', '줌 인/아웃'],
    ['Space + 드래그', '캔버스 이동(팬)'],
    ['휠 버튼 드래그', '캔버스 이동(팬)']
  ]},
  { group: '리사이즈 수식어 (드래그 중)', items: [
    ['Shift + 드래그', '가로세로 비율 유지'],
    ['Alt + 드래그', '한 축 잠금']
  ]}
];

/* ════════════════════════════════
   TOUR: 투어 가이드
════════════════════════════════ */
var _gmTourIdx    = 0;
var _gmTourActive = false;

function gmTourStart() {
  _gmTourIdx    = 0;
  _gmTourActive = true;
  _gmDrawerClose();
  var ov = document.getElementById('gm-tour-overlay');
  ov.classList.add('active');
  ov.classList.remove('frost');
  document.getElementById('gm-tour-card').classList.remove('hidden');
  document.getElementById('gm-tour-done').classList.add('hidden');
  _gmTourRender(0);
}

/* kind 'step'만 카운트해 현재 번호/총계 반환 (intro·done 제외) */
function _gmTourStepMeta(idx) {
  var total = 0, num = 0;
  for (var i = 0; i < GM_TOUR_STEPS.length; i++) {
    if (GM_TOUR_STEPS[i].kind === 'step') {
      total++;
      if (i === idx) num = total;
    }
  }
  return { num: num, total: total };
}

function _gmTourGetRect(selector) {
  var parts = selector.split(',');
  for (var i = 0; i < parts.length; i++) {
    var el = document.querySelector(parts[i].trim());
    /* offsetParent는 position:fixed 요소(#float-tabs 등)에서 null이라 가시성 판정 불가 —
       getBoundingClientRect의 실측 크기로 판정 */
    if (el && el.getClientRects().length > 0) {
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return { top: r.top, left: r.left, width: r.width, height: r.height };
      }
    }
  }
  return null;
}

function _gmTourCalcPos(rect, placement) {
  var PAD = 16, W = 264, H = 220;
  var vw = window.innerWidth, vh = window.innerHeight;
  var top, left;
  if (placement === 'bottom-left') {
    top  = rect.top + rect.height + PAD;
    left = rect.left + rect.width - W;
  } else if (placement === 'bottom') {
    top  = rect.top + rect.height + PAD;
    left = rect.left;
  } else if (placement === 'left') {
    top  = rect.top;
    left = rect.left - W - PAD;
    if (left < PAD) left = rect.left + rect.width + PAD;
  } else if (placement === 'right') {
    top  = rect.top;
    left = rect.left + rect.width + PAD;
    if (left + W > vw - PAD) left = rect.left - W - PAD;
  } else {
    top  = rect.top + rect.height + PAD;
    left = rect.left;
  }
  top  = Math.max(PAD, Math.min(top,  vh - H - PAD));
  left = Math.max(PAD, Math.min(left, vw - W - PAD));
  return { top: top, left: left };
}

function _gmTourRender(idx) {
  var step    = GM_TOUR_STEPS[idx];
  var overlay = document.getElementById('gm-tour-overlay');
  var hl      = document.getElementById('gm-tour-highlight');
  var card    = document.getElementById('gm-tour-card');
  var nextBtn = document.getElementById('gm-tour-btn-next');
  var prevBtn = document.getElementById('gm-tour-btn-prev');
  var panelsEl = document.getElementById('gm-tour-panels');

  document.getElementById('gm-tour-title').textContent = step.title;
  document.getElementById('gm-tour-desc').textContent  = step.desc;

  /* 패널 한 줄 설명 목록 (패널 스텝 전용) */
  panelsEl.innerHTML = '';
  if (step.panels) {
    step.panels.forEach(function(row) {
      var r = document.createElement('div');
      r.className = 'gm-tour-panel-row';
      var n = document.createElement('span');
      n.className = 'gm-tour-panel-name';
      n.textContent = row[0];
      var d = document.createElement('span');
      d.className = 'gm-tour-panel-desc';
      d.textContent = row[1];
      r.appendChild(n); r.appendChild(d);
      panelsEl.appendChild(r);
    });
    panelsEl.classList.remove('hidden');
  } else {
    panelsEl.classList.add('hidden');
  }

  /* ── 환영(intro) 화면 — 중앙·넓게, 링·blur 배경 ── */
  if (step.kind === 'intro') {
    card.classList.add('intro');
    overlay.classList.add('frost');
    hl.classList.add('hidden');
    nextBtn.textContent = '사용하기 →';
    card.style.top = ''; card.style.left = '';
    card.classList.remove('hidden');
    return;
  }

  /* ── 안내(step) 화면 — 대상 crisp + 글로우 링 ── */
  card.classList.remove('intro');
  overlay.classList.remove('frost'); /* 대상을 흐리지 않도록 blur 끔(라이트 스크림은 링이 담당) */

  var meta = _gmTourStepMeta(idx);
  document.getElementById('gm-tour-step-num').textContent = meta.num;
  document.getElementById('gm-tour-step-of').textContent  = '/ ' + meta.total;
  var isLast = (idx === GM_TOUR_STEPS.length - 1);
  nextBtn.textContent = isLast ? '완료' : '다음 →';
  prevBtn.disabled = false; /* 첫 스텝에서 이전 → 환영 화면 */

  var dotsEl = document.getElementById('gm-tour-dots');
  dotsEl.innerHTML = '';
  for (var i = 0; i < meta.total; i++) {
    var dot = document.createElement('div');
    dot.className = 'gm-tour-dot' + (i === meta.num - 1 ? ' active' : '');
    dotsEl.appendChild(dot);
  }

  card.classList.remove('hidden');

  /* 환영 화면(중앙)에서 넘어온 직후엔 inline 위치가 비어 있음 → 중앙에서 출발하도록 시드
     (좌상단 코너에서 슬라이드되는 깜빡임 방지) */
  if (!card.style.top) {
    card.style.top  = (window.innerHeight / 2 - 110) + 'px';
    card.style.left = (window.innerWidth  / 2 - 132) + 'px';
  }

  /* 대상 측정 — nav 전환/레이아웃 반영 후 다음 프레임에 */
  requestAnimationFrame(function() {
    var rect = _gmTourGetRect(step.target);
    if (rect) {
      var P = 6;
      hl.style.top    = (rect.top    - P) + 'px';
      hl.style.left   = (rect.left   - P) + 'px';
      hl.style.width  = (rect.width  + P * 2) + 'px';
      hl.style.height = (rect.height + P * 2) + 'px';
      hl.classList.remove('hidden');

      var pos = _gmTourCalcPos(rect, step.placement);
      card.style.top  = pos.top  + 'px';
      card.style.left = pos.left + 'px';

      requestAnimationFrame(function() {
        var cardH = card.offsetHeight || 220;
        var vw = window.innerWidth, vh = window.innerHeight;
        var t = Math.max(16, Math.min(parseFloat(card.style.top),  vh - cardH - 16));
        var l = Math.max(16, Math.min(parseFloat(card.style.left), vw - 264   - 16));
        card.style.top  = t + 'px';
        card.style.left = l + 'px';
      });
    } else {
      hl.classList.add('hidden');
      card.style.top  = (window.innerHeight / 2 - 110) + 'px';
      card.style.left = (window.innerWidth  / 2 - 132) + 'px';
    }
  });
}

function _gmTourNext() {
  if (_gmTourIdx < GM_TOUR_STEPS.length - 1) {
    _gmTourIdx++;
    _gmTourRender(_gmTourIdx);
  } else {
    _gmTourShowDone();
  }
}

function _gmTourPrev() {
  if (_gmTourIdx > 0) {
    _gmTourIdx--;
    _gmTourRender(_gmTourIdx);
  }
}

function _gmTourShowDone() {
  document.getElementById('gm-tour-card').classList.add('hidden');
  document.getElementById('gm-tour-highlight').classList.add('hidden');
  document.getElementById('gm-tour-overlay').classList.add('frost');
  document.getElementById('gm-tour-done').classList.remove('hidden');
}

function _gmTourClose() {
  _gmTourActive = false;
  var ov = document.getElementById('gm-tour-overlay');
  ov.classList.remove('active', 'frost', 'dim');
  var card = document.getElementById('gm-tour-card');
  card.classList.add('hidden');
  card.classList.remove('intro');
  document.getElementById('gm-tour-highlight').classList.add('hidden');
  document.getElementById('gm-tour-done').classList.add('hidden');
  try { localStorage.setItem('gm_tour_seen', '1'); } catch(e) {}
}

window.addEventListener('resize', function() {
  if (_gmTourActive && !document.getElementById('gm-tour-card').classList.contains('hidden')) {
    _gmTourRender(_gmTourIdx);
  }
});

/* 키보드 조작 — →/Enter 다음, ← 이전, Esc 닫기 */
window.addEventListener('keydown', function(e) {
  if (!_gmTourActive) return;
  if (e.key === 'Escape') { e.preventDefault(); _gmTourClose(); return; }
  var doneVisible = !document.getElementById('gm-tour-done').classList.contains('hidden');
  if (doneVisible) {
    if (e.key === 'Enter') { e.preventDefault(); _gmTourClose(); }
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); _gmTourNext(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); _gmTourPrev(); }
});

/* ════════════════════════════════
   DRAWER: ? 드로어
════════════════════════════════ */
var _gmDrawerIsOpen = false;

function _gmToggleDrawer() {
  _gmDrawerIsOpen ? _gmDrawerClose() : _gmDrawerOpen();
}

function _gmDrawerOpen() {
  _gmDrawerIsOpen = true;
  document.getElementById('gm-drawer').classList.add('open');
}

function _gmDrawerClose() {
  _gmDrawerIsOpen = false;
  var el = document.getElementById('gm-drawer');
  if (el) el.classList.remove('open');
}

function _gmDrawerReplayTour() {
  _gmDrawerClose();
  setTimeout(gmTourStart, 120);
}

/* 드로어 상단 패널 설명 — 타일 그리드 폐지, 투어와 같은 줄글 목록 (사용자 지시 2026-07-09) */
function _gmBuildPanelList() {
  var container = document.getElementById('gm-panel-list');
  if (!container || container.childElementCount > 0) return;
  GM_PANELS.forEach(function(row) {
    var r = document.createElement('div');
    r.className = 'gm-panel-row';
    var n = document.createElement('span');
    n.className = 'gm-panel-name';
    n.textContent = row[0];
    var d = document.createElement('span');
    d.className = 'gm-panel-desc';
    d.textContent = row[1];
    r.appendChild(n); r.appendChild(d);
    container.appendChild(r);
  });
}

function _gmBuildShortcuts() {
  var container = document.getElementById('gm-sc-body');
  if (!container || container.childElementCount > 0) return;
  GM_SHORTCUTS.forEach(function(grp) {
    var g = document.createElement('div');
    g.className = 'gm-sc-group';

    var h = document.createElement('div');
    h.className = 'gm-sc-group-title';
    h.textContent = grp.group;
    g.appendChild(h);

    grp.items.forEach(function(row) {
      var r = document.createElement('div');
      r.className = 'gm-sc-row';
      r.appendChild(_gmBuildKeys(row[0]));
      var desc = document.createElement('span');
      desc.className = 'gm-sc-desc';
      desc.textContent = row[1];
      r.appendChild(desc);
      g.appendChild(r);
    });
    container.appendChild(g);
  });
}

/* 'Ctrl+Y / Ctrl+Shift+Z' → [Ctrl]+[Y] / [Ctrl]+[Shift]+[Z]
   키마다 배지를 씌워 좁은 드로어에서도 줄이 깨지지 않고 읽히게 한다(세션54).
   구분자(+, /)는 별도 span이라 줄바꿈이 배지 사이에서만 일어남. */
function _gmBuildKeys(spec) {
  var wrap = document.createElement('span');
  wrap.className = 'gm-sc-key';
  spec.split(' / ').forEach(function(alt, ai) {
    if (ai > 0) {
      var or = document.createElement('span');
      or.className = 'gm-sc-sep gm-sc-or';
      or.textContent = '/';
      wrap.appendChild(or);
    }
    alt.split(/\s*\+\s*/).forEach(function(key, ki) {
      if (ki > 0) {
        var plus = document.createElement('span');
        plus.className = 'gm-sc-sep';
        plus.textContent = '+';
        wrap.appendChild(plus);
      }
      var cap = document.createElement('kbd');
      cap.className = 'gm-sc-cap';
      cap.textContent = key;
      wrap.appendChild(cap);
    });
  });
  return wrap;
}

/* ── 초기화 ── */
window.addEventListener('load', function() {
  /* 세션54: switchNav 래핑 제거 — 탭 힌트 배너 전용이었음(기능 폐지) */

  /* 드로어 내용 빌드 */
  _gmBuildPanelList();
  _gmBuildShortcuts();

  /* 드로어 바깥 클릭 닫기 */
  document.addEventListener('mousedown', function(e) {
    if (!_gmDrawerIsOpen) return;
    var drawer = document.getElementById('gm-drawer');
    var btn    = document.getElementById('gm-help-btn');
    if (drawer && !drawer.contains(e.target) && btn && !btn.contains(e.target)) {
      _gmDrawerClose();
    }
  });

  /* 첫 방문이면 투어 자동 실행 (재방문 시엔 아무것도 띄우지 않음 — 힌트 배너 폐지) */
  try {
    if (!localStorage.getItem('gm_tour_seen')) setTimeout(gmTourStart, 400);
  } catch(e) {}
});
