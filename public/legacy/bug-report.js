/* 버그 제보 우측 드로어 */

var _gmTurnstileToken = '';
function _gmTurnstileCallback(token) { _gmTurnstileToken = token; }

function _gmBugReportOpen() {
  var d = document.getElementById('bug-report-drawer');
  if (d) d.classList.add('brd-open');
}

function _gmBugReportClose() {
  var d = document.getElementById('bug-report-drawer');
  if (d) d.classList.remove('brd-open');
}

function _gmBugReportToggle() {
  var d = document.getElementById('bug-report-drawer');
  if (!d) return;
  if (d.classList.contains('brd-open')) {
    _gmBugReportClose();
  } else {
    _gmBugReportOpen();
  }
}

function _gmBugReportOnOsChange() {
  var v = document.getElementById('br-os').value;
  document.getElementById('br-os-other').style.display = (v === '기타') ? '' : 'none';
}

function _gmBugReportOnBrowserChange() {
  var v = document.getElementById('br-browser').value;
  document.getElementById('br-browser-other').style.display = (v === '기타') ? '' : 'none';
}

function _gmBugReportOnAreaChange() {
  var v = document.getElementById('br-area').value;
  document.getElementById('br-area-other').style.display = (v === '기타') ? '' : 'none';
}

function _gmBugReportShowError(elId, msg) {
  var el = document.getElementById(elId);
  el.textContent = msg;
  el.style.display = msg ? '' : 'none';
}

function _gmBugReportValidate() {
  var os = document.getElementById('br-os').value;
  var osOther = document.getElementById('br-os-other').value.trim();
  var browser = document.getElementById('br-browser').value;
  var browserOther = document.getElementById('br-browser-other').value.trim();
  var detail = document.getElementById('br-detail').value.trim();
  var errEnv = '', errContent = '';

  if (!os || !browser) {
    errEnv = '운영체제와 브라우저를 모두 선택해 주세요.';
  } else if (os === '기타' && !osOther) {
    errEnv = '운영체제를 입력해 주세요.';
  } else if (browser === '기타' && !browserOther) {
    errEnv = '브라우저를 입력해 주세요.';
  }

  if (!detail) {
    errContent = '버그 내용을 입력해 주세요.';
  }

  _gmBugReportShowError('br-err-env', errEnv);
  _gmBugReportShowError('br-err-content', errContent);
  return !errEnv && !errContent;
}

function _gmBugReportReset() {
  document.getElementById('br-os').value = '';
  document.getElementById('br-browser').value = '';
  document.getElementById('br-area').value = '';
  document.getElementById('br-os-other').value = '';
  document.getElementById('br-browser-other').value = '';
  document.getElementById('br-area-other').value = '';
  document.getElementById('br-detail').value = '';
  document.getElementById('br-os-other').style.display = 'none';
  document.getElementById('br-browser-other').style.display = 'none';
  document.getElementById('br-area-other').style.display = 'none';
  _gmBugReportShowError('br-err-env', '');
  _gmBugReportShowError('br-err-content', '');
}

function showBugReportToast(msg) {
  var t = document.getElementById('bug-report-toast');
  t.querySelector('.brd-toast-msg').textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth; /* 리플로우 강제 — 체크 팝 애니메이션 재트리거 */
  t.classList.add('show');
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(function() { t.classList.remove('show'); }, 2900);
}

async function _gmBugReportSubmit() {
  if (!_gmBugReportValidate()) return;

  /* Honeypot — 봇이 채우면 조용히 무시 */
  if (document.getElementById('br-honeypot').value) return;

  /* Turnstile 토큰 확인 */
  var token = _gmTurnstileToken || (window.turnstile && turnstile.getResponse()) || '';
  if (!token) {
    _gmBugReportShowError('br-err-content', '보안 검사 중입니다. 잠시 후 다시 시도해 주세요.');
    return;
  }

  var os      = document.getElementById('br-os').value;
  var browser = document.getElementById('br-browser').value;
  var area    = document.getElementById('br-area').value;
  var payload = {
    os:      os      === '기타' ? document.getElementById('br-os-other').value.trim()      : os,
    browser: browser === '기타' ? document.getElementById('br-browser-other').value.trim() : browser,
    area:    area    === '기타' ? document.getElementById('br-area-other').value.trim()    : (area || '미선택'),
    detail:  document.getElementById('br-detail').value.trim(),
    cf_turnstile_response: token,
    meta: {
      userAgent: navigator.userAgent,
      screen:    window.screen.width + 'x' + window.screen.height,
      viewport:  window.innerWidth + 'x' + window.innerHeight,
      url:       location.href,
      at:        new Date().toISOString()
    }
  };

  try {
    var res = await fetch('https://bug-report-worker.ddsgridbugreports.workers.dev', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('server error');
    _gmTurnstileToken = '';
    if (window.turnstile) turnstile.reset();
    showBugReportToast('문의가 접수되었습니다. 제보해주셔서 감사합니다.');
    setTimeout(function() { _gmBugReportClose(); _gmBugReportReset(); }, 1300);
  } catch (e) {
    _gmBugReportShowError('br-err-content', '전송에 실패했습니다. 잠시 후 다시 시도해 주세요.');
  }
}
