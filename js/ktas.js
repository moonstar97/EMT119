/* Pre-KTAS 도우미 — 주증상을 고르고 해당 기준을 누르면 환자분류 LEVEL을 찾아 줌
   근거 자료: 「증상에 따른 중증/긴급도 분류 2021 (한국형 응급환자 분류도구) ver1.6」 → js/ktas-data.js */
window.EMS = window.EMS || {};

(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).replace(/[\s()\-–·/,]/g, '').toLowerCase();

  EMS.KTAS_LEVELS = { 1: '소생', 2: '긴급', 3: '응급', 4: '준응급', 5: '비응급' };
  const SECTIONS = [
    ['v', '① 활력징후 1차 고려사항', '의식·순환·호흡·체온 상태'],
    ['o', '② 그 밖의 1차 고려사항', '통증 정도·출혈성 질환·사고기전 등'],
    ['s2', '③ 증상별 2차 고려사항', '이 증상에만 해당하는 기준'],
  ];

  /* 앞 단계에서 입력한 값으로 해당 가능성이 있는 기준 표시 (자동 선택은 하지 않음) */
  function hints(d) {
    const num = k => [d['v1_' + k], d['v2_' + k]].map(parseFloat).filter(n => !isNaN(n));
    const g = ['gcsE', 'gcsV', 'gcsM'].map(k => parseInt(d[k]));
    const gcs = g.every(n => !isNaN(n)) ? g[0] + g[1] + g[2] : null;
    const spo2 = num('spo2'), sbp = num('sbp'), bt = num('bt'), bst = num('bst');
    const any = (a, f) => a.some(f);
    return [
      [/무의식/, d.avpu === 'U' || (gcs != null && gcs <= 8)],
      [/의식변화/, ['V', 'P'].includes(d.avpu) || (gcs != null && gcs >= 9 && gcs <= 13)],
      [/중증 호흡곤란/, any(spo2, v => v < 90)],
      [/중등도 호흡곤란/, any(spo2, v => v >= 90 && v < 92)],
      [/경증 호흡곤란/, any(spo2, v => v >= 92 && v <= 94)],
      [/^쇼크|혈역학적 장애/, any(sbp, v => v < 90)],
      [/^열[ ,(]|T≥38/, any(bt, v => v >= 38)],
      [/저체온|T<36/, any(bt, v => v < 35)],
      [/혈당 ?<54|저혈당/, any(bst, v => v < 54)],
    ].filter(([, ok]) => ok).map(([re]) => re);
  }

  EMS.KtasHelper = function ({ getData, onApply }) {
    const dlg = $('#ktasDlg');
    let st = { age: 'adult', cat: '', code: '', q: '', sel: new Set(), view: 'pick' };

    const list = () => EMS.KTAS_DATA[st.age];
    const sym = () => list().find(e => e.c === st.code);
    const items = e => ({
      v: e.v, o: e.o,
      s2: e.s2.filter(([, t]) => t !== '활력징후'),   // 「활력징후」만 적힌 줄은 1차 고려사항을 따르라는 뜻
    });

    function result() {
      const e = sym(); if (!e) return null;
      const its = items(e), picked = [];
      st.sel.forEach(k => { const [sec, i] = k.split(':'); const it = its[sec][+i]; if (it) picked.push([sec, ...it]); });
      if (!picked.length) return null;
      const lv = Math.min(...picked.map(p => p[1]));
      return { lv, top: picked.filter(p => p[1] === lv), picked };
    }

    function render() {
      const d = getData();
      $('#ktasAge').innerHTML = [['adult', '성인 (15세 이상)'], ['peds', '소아 (15세 미만)']].map(([k, t]) =>
        `<button type="button" class="kage${st.age === k ? ' on' : ''}" data-age="${k}" aria-pressed="${st.age === k}">${t}</button>`).join('');
      const pick = st.view === 'pick';
      $('#ktasPick').hidden = !pick; $('#ktasCritWrap').hidden = pick;

      if (pick) {
        const cats = EMS.KTAS_CATS.filter(c => list().some(e => e.g === c));
        $('#ktasCats').innerHTML = [['', '전체']].concat(cats.map(c => [c, c])).map(([k, t]) =>
          `<button type="button" class="kcat${st.cat === k ? ' on' : ''}" data-cat="${esc(k)}">${esc(t)}</button>`).join('');
        const q = norm(st.q);
        const syms = list().filter(e => (!st.cat || e.g === st.cat) && (!q || norm(e.n).includes(q)));
        $('#ktasSyms').innerHTML = syms.length
          ? syms.map(e => `<button type="button" class="ksym" data-code="${e.c}"><b>${esc(e.n)}</b><small>${esc(e.g)} · ${e.c}</small></button>`).join('')
          : `<p class="hint">검색 결과가 없습니다. 다른 낱말로 찾거나 분류를 「전체」로 바꿔 보세요.</p>`;
      } else {
        const e = sym(), its = items(e), hs = hints(d);
        $('#ktasSymTitle').innerHTML = `<b>${esc(e.n)}</b> <small>${esc(e.g)} · NACRS ${e.c} · ${st.age === 'adult' ? '성인' : '소아'}</small>`;
        $('#ktasCrit').innerHTML = SECTIONS.map(([sec, title, sub]) => {
          if (!its[sec].length) return '';
          return `<section class="ksec"><h3>${title} <small>${sub}</small></h3>` + its[sec].map(([lv, t], i) => {
            const k = `${sec}:${i}`, on = st.sel.has(k), sug = sec !== 's2' && hs.some(re => re.test(t));
            return `<button type="button" class="kitem${on ? ' on' : ''}" data-k="${k}" aria-pressed="${on}"><span class="klv l${lv}">${lv}</span><span class="kt">${esc(t)}</span>${sug ? '<em class="ksug">입력값 해당</em>' : ''}</button>`;
          }).join('') + `</section>`;
        }).join('') + (e.note ? `<div class="knote">${e.note.map(esc).join('<br>')}</div>` : '');
      }

      const r = result();
      $('#ktasFoot').innerHTML = pick
        ? `<span class="kres muted">주증상을 고르세요</span>`
        : r
          ? `<span class="kres"><span class="klv big l${r.lv}">${r.lv}</span><span>LEVEL ${r.lv} · ${EMS.KTAS_LEVELS[r.lv]}<small>${esc(r.top.map(p => p[2]).join(' / '))}</small></span></span>
             <button type="button" class="btn primary" id="ktasApply">이 단계로 적용</button>`
          : `<span class="kres muted">해당하는 기준을 모두 누르세요. 숫자가 가장 작은 단계가 LEVEL이 됩니다.</span>`;
    }

    function open() {
      const d = getData();
      const age = parseFloat(d.ptAge);
      st.age = d.ktasAge === '소아' ? 'peds' : d.ktasAge === '성인' ? 'adult'
        : (d.ptAgeUnit === '개월' || (!isNaN(age) && age < 15)) ? 'peds' : 'adult';
      st.sel = new Set(); st.q = ''; $('#ktasSearch').value = '';
      // 이전에 고른 증상이 있으면 그 화면에서 시작
      const prev = (d.ktasSymptom || '').split(' ')[0];
      st.code = prev && list().some(e => e.c === prev) ? prev : '';
      st.view = st.code ? 'crit' : 'pick';
      render(); dlg.showModal();
      $('#ktasBody').scrollTop = 0;
    }

    dlg.addEventListener('click', ev => {
      const t = ev.target;
      const a = t.closest('[data-age]'); if (a) { st.age = a.dataset.age; st.code = ''; st.sel.clear(); st.view = 'pick'; return render(); }
      const c = t.closest('[data-cat]'); if (c) { st.cat = c.dataset.cat; return render(); }
      const s = t.closest('[data-code]'); if (s) { st.code = s.dataset.code; st.sel.clear(); st.view = 'crit'; render(); $('#ktasBody').scrollTop = 0; return; }
      const k = t.closest('[data-k]'); if (k) { st.sel.has(k.dataset.k) ? st.sel.delete(k.dataset.k) : st.sel.add(k.dataset.k); return render(); }
      if (t.closest('#ktasBack')) { st.view = 'pick'; st.sel.clear(); render(); return; }
      if (t.closest('#ktasClose')) return dlg.close();
      if (t.closest('#ktasApply')) {
        const r = result(), e = sym(); if (!r) return;
        const secName = { v: '활력징후 1차', o: '그 밖의 1차', s2: '증상별 2차' };
        onApply({
          level: String(r.lv),
          age: st.age === 'adult' ? '성인' : '소아',
          symptom: `${e.c} ${e.n}`,
          reason: r.top.map(p => `${p[2]} (${secName[p[0]]})`).join('; '),
        });
        dlg.close();
      }
    });
    $('#ktasSearch').addEventListener('input', ev => { st.q = ev.target.value; if (st.q) st.cat = ''; render(); });

    return { open };
  };
})();
