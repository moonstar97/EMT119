/* 수업 코드 입력 화면
   - 자동 코드: config.js의 key·start·days. 고른 요일마다 코드가 바뀌고 다음에 바뀌기 전날까지 유효 (기한 없음)
   - 고정 코드: config.js의 hash 하나. 교수가 새 config.js를 올리면 바뀜
   한 번 맞히면 코드가 바뀔 때까지 그 기기에서는 다시 묻지 않습니다. 앱을 열 때와 앱 화면으로 돌아올 때마다 확인합니다.
   ※ 서버 없는 앱이라 일반 사용자를 막는 정도의 잠금입니다. */
(function () {
  window.EMS = window.EMS || {};
  let A = EMS.ACCESS || {};
  const KEY = 'ems119.access', FAIL = 'ems119.access.fail';
  const root = document.documentElement;
  const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const fmt = d => { const [, m, dd] = d.split('-'); return `${+m}월 ${+dd}일`; };

  /* 지금 맞혀야 할 코드: { id(기기에 저장할 표시), check(입력값), since } 또는 null(잠금 없음) */
  function expected() {
    if (A.key && Array.isArray(A.days) && A.start) {
      const since = EMS.periodStart(A, EMS.localDate());
      if (!since) return null;                               // 시작일 전에는 잠금 없음
      const code = EMS.codeFromKey(A.key, since);
      return { id: 'auto:' + A.key.slice(0, 16) + ':' + since, since, check: v => EMS.normalizeCode(v) === code.toLowerCase() };
    }
    if (A.hash) return { id: A.hash, check: v => EMS.hashCode(A.salt || '', v) === A.hash };
    return null;
  }

  function unlock() { root.classList.remove('locked'); const g = document.getElementById('gate'); g && g.remove(); }

  function lock(exp) {
    const old = document.getElementById('gate');
    if (old && old.dataset.id === exp.id) return;
    old && old.remove();
    root.classList.add('locked');
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => build(exp), { once: true }); else build(exp);
  }

  function build(exp) {
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    const g = document.createElement('div');
    g.id = 'gate'; g.dataset.id = exp.id;
    g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'gateTitle');
    const again = !!stored();   // 전에 들어온 적 있음 → 코드가 바뀐 경우
    g.innerHTML = `
      <form class="gbox" autocomplete="off" novalidate>
        <img src="icons/icon-192.png" alt="" class="glogo" width="84" height="84">
        <h1 id="gateTitle">119 구급활동일지 <small>교육 실습용</small></h1>
        ${again ? `<p class="gnew">${exp.since ? `${fmt(exp.since)} 수업 코드로 바뀌었습니다.` : '수업 코드가 바뀌었습니다.'} 새 코드를 입력하세요.<br><small>작성하던 일지는 그대로 남아 있습니다.</small></p>` : ''}
        <label for="gateCode">수업 코드를 입력하세요</label>
        <div class="gfield">
          <input id="gateCode" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-describedby="gateMsg">
          <button type="button" class="gshow" aria-label="코드 보이기" aria-pressed="false">👁</button>
        </div>
        <button type="submit" class="btn primary gbtn">들어가기</button>
        <p id="gateMsg" class="gmsg" aria-live="assertive"></p>
        <p class="ghint">수업 코드는 담당 교수님께 받으세요. 한 번 들어가면 코드가 바뀔 때까지 이 기기에서는 다시 묻지 않습니다.</p>
      </form>`;
    document.body.appendChild(g);
    const input = g.querySelector('#gateCode'), msg = g.querySelector('#gateMsg'), btn = g.querySelector('.gbtn');
    setTimeout(() => input.focus(), 50);

    g.querySelector('.gshow').onclick = e => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      e.currentTarget.setAttribute('aria-pressed', String(show));
      input.focus();
    };

    const fails = () => { try { return JSON.parse(localStorage.getItem(FAIL)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
    g.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const f = fails(), now = Date.now();
      if (f.until > now) { msg.textContent = `잠시 후 다시 시도하세요 (${Math.ceil((f.until - now) / 1000)}초)`; return; }
      if (!EMS.normalizeCode(input.value)) { msg.textContent = '수업 코드를 입력하세요'; input.focus(); return; }
      btn.disabled = true; msg.textContent = '확인 중…';
      setTimeout(() => {                                   // 화면에 「확인 중」을 먼저 그린 뒤 계산
        const good = exp.check(input.value);
        btn.disabled = false;
        if (good) {
          try { localStorage.setItem(KEY, exp.id); localStorage.removeItem(FAIL); } catch { /* 무시 */ }
          unlock(); return;
        }
        f.n += 1;
        if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; msg.textContent = '5번 틀렸습니다. 30초 뒤에 다시 시도하세요'; }
        else msg.textContent = `수업 코드가 맞지 않습니다 (${f.n}/5)`;
        try { localStorage.setItem(FAIL, JSON.stringify(f)); } catch { /* 무시 */ }
        input.select();
      }, 30);
    };
  }

  function evaluate() {
    const exp = expected();
    if (!exp || stored() === exp.id) return unlock();
    lock(exp);
  }

  /* 서버의 config.js를 다시 읽어 바뀌었는지 확인 (인터넷이 안 되면 갖고 있는 설정으로 날짜만 다시 확인) */
  let checking = false;
  async function recheck() {
    if (checking) return;
    checking = true;
    try {
      if (location.protocol.startsWith('http')) {
        const t = await fetch('js/config.js?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '');
        const m = t.match(/EMS\.ACCESS\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
        if (m) { try { A = JSON.parse(m[1]); EMS.ACCESS = A; } catch { /* 형식 오류 → 기존 설정 유지 */ } }
      }
    } catch { /* 오프라인 */ } finally { checking = false; evaluate(); }
  }

  evaluate();
  window.addEventListener('load', recheck);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recheck(); });
  window.addEventListener('pageshow', e => { if (e.persisted) recheck(); });
})();
