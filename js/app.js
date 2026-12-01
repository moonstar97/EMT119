/* 구급활동일지 실습 앱 — 화면 렌더링 · 자동 임시저장 · 목록 · 내보내기 */
'use strict';
(function () {
const { STEPS, FIELDS, TIMES, VITALS, GCS, OPT, has } = EMS;

/* ───────── 유틸 ───────── */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const isEmpty = v => v == null || v === '' || v === false || (Array.isArray(v) && v.length === 0);
const KEY_REC = 'ems119.records.v2', KEY_DRAFT = 'ems119.draft.v2', KEY_THEME = 'ems119.theme';

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2000); }
function loadRecords() { try { return JSON.parse(localStorage.getItem(KEY_REC)) || []; } catch { return []; } }
function saveRecords(a) {
  try { localStorage.setItem(KEY_REC, JSON.stringify(a)); return true; }
  catch { toast('저장 공간이 부족합니다. 오래된 일지를 내보낸 뒤 삭제하세요'); return false; }
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ───────── 렌더링 ───────── */
function optHTML(o) { return o === '' ? '<option value="">선택</option>' : `<option value="${esc(o)}">${esc(o)}</option>`; }
function chips(f, type) {
  return `<div class="opts${f.big ? ' big' : ''}" role="${type === 'radio' ? 'radiogroup' : 'group'}" aria-labelledby="l_${f.id}">` +
    f.options.map(o => `<label class="opt"><input type="${type}" name="f_${f.id}" value="${esc(o)}" data-f="${f.id}"><span>${esc(o)}</span></label>`).join('') + '</div>';
}
function nowBtn(id, label) { return `<button type="button" class="nowbtn" data-now="${id}" aria-label="${label} 현재 시각 입력">현재</button>`; }

function fieldHTML(f) {
  const req = f.required ? '<span class="req" aria-hidden="true">*</span>' : '';
  const unit = f.unit ? ` <small>(${esc(f.unit)})</small>` : '';
  const forable = ['text', 'number', 'date', 'time', 'tel', 'select', 'textarea'].includes(f.type);
  const label = f.label ? (forable
    ? `<label class="flabel" for="f_${f.id}" id="l_${f.id}">${esc(f.label)}${unit}${req}</label>`
    : `<span class="flabel" id="l_${f.id}">${esc(f.label)}${unit}${req}</span>`) : '';
  const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
  const ra = f.required ? ' aria-required="true"' : '';
  let c = '';
  switch (f.type) {
    case 'text': case 'tel': case 'date':
      c = `<input type="${f.type}" id="f_${f.id}" data-f="${f.id}"${ph}${ra}${f.inputmode ? ` inputmode="${f.inputmode}"` : ''}>`; break;
    case 'time':
      c = `<div class="withbtn"><input type="time" id="f_${f.id}" data-f="${f.id}"${ra}>${f.now ? nowBtn(f.id, f.label) : ''}</div>`; break;
    case 'number':
      c = `<input type="number" id="f_${f.id}" data-f="${f.id}" inputmode="${f.inputmode || 'decimal'}" step="${f.step || '1'}" min="0"${ph}${ra}>`; break;
    case 'textarea':
      c = (f.templates ? `<div class="tplbar noprint"><button type="button" class="tplbtn" data-tpl="SAMPLE">＋ SAMPLE 템플릿 자동삽입</button><button type="button" class="tplbtn" data-tpl="OPQRST">＋ OPQRST 템플릿 자동삽입</button></div>` : '') +
          `<textarea id="f_${f.id}" data-f="${f.id}" rows="${f.rows || 4}"${ph}${ra}></textarea>`; break;
    case 'select':
      c = `<select id="f_${f.id}" data-f="${f.id}">${f.options.map(optHTML).join('')}</select>`; break;
    case 'radio':  c = chips(f, 'radio'); break;
    case 'checks': c = chips(f, 'checkbox'); break;
    case 'check':
      c = `<div class="opts"><label class="opt"><input type="checkbox" data-f="${f.id}" data-bool="1" id="f_${f.id}"><span>${esc(f.text)}</span></label></div>`; break;
    case 'times':
      c = `<div class="times">` + TIMES.map(t =>
        `<div class="tcell"><label for="f_${t.id}">${t.label}${t.id === 'tCall' ? '<span class="req">*</span>' : ''}</label><div class="withbtn"><input type="time" id="f_${t.id}" data-f="${t.id}">${nowBtn(t.id, t.label)}</div></div>`
      ).join('') + `</div><div class="durs" id="durs" aria-live="polite"></div>`; break;
    case 'rrn':
      c = `<div class="rrn"><input type="text" id="f_rrnFront" data-f="rrnFront" inputmode="numeric" maxlength="6" placeholder="YYMMDD" aria-label="앞 6자리 (가상)">
           <span class="mask">-</span><input type="text" class="one" id="f_rrnSex" data-f="rrnSex" inputmode="numeric" maxlength="1" placeholder="0" aria-label="뒷자리 첫 숫자 (가상)">
           <span class="mask" aria-hidden="true">●●●●●●</span><button type="button" class="nowbtn wide" id="btnFakeRrn">가상 번호 생성</button></div>
           <span class="hint">뒷자리는 첫 숫자만 입력하고 나머지는 자동으로 가려집니다. <b>실제 번호는 절대 입력하지 마세요.</b></span>`; break;
    case 'gcs':
      c = `<div class="gcs">` + Object.entries(GCS).map(([k, g]) =>
        `<div class="gcsrow"><span class="gcsname">${g.t}</span><div class="opts" role="radiogroup" aria-label="${g.t}">` +
        g.o.map(([val, t]) => `<label class="opt"><input type="radio" name="f_${k}" value="${val}" data-f="${k}"><span>${esc(t)}</span></label>`).join('') +
        `</div></div>`).join('') +
        `<div class="gcsbadge" id="gcsBadge" aria-live="polite">GCS <b>–</b><small>세 항목을 모두 선택하세요</small></div></div>`; break;
    case 'vitals':
      c = `<div class="vwrap"><table class="vitals"><thead><tr><th scope="col">항목</th><th scope="col">1차 측정</th><th scope="col">2차 측정</th></tr></thead><tbody>` +
        VITALS.map(v => `<tr><th scope="row">${v.t}${v.u ? `<small>${v.u}</small>` : ''}</th>` + [1, 2].map(n => {
          const id = `v${n}_${v.k}`;
          return v.type === 'time'
            ? `<td><div class="withbtn"><input type="time" id="f_${id}" data-f="${id}" aria-label="${n}차 측정 시각">${nowBtn(id, n + '차 측정')}</div></td>`
            : `<td data-abn="${v.k}"><input type="number" inputmode="decimal" step="${v.step || '1'}" min="0" id="f_${id}" data-f="${id}" aria-label="${n}차 ${v.t} ${v.u || ''}"></td>`;
        }).join('') + `</tr>`).join('') +
        `</tbody></table></div><span class="hint">빨간 칸 = 성인 기준 주의 범위 (학습 참고용, 연령·상황에 따라 다름)</span>`; break;
    case 'ktasHelper':
      c = `<div class="ktashelp"><button type="button" class="btn primary" id="btnKtas">🧭 Pre-KTAS 단계 찾기</button>
           <input type="hidden" data-f="ktasAge"><input type="hidden" data-f="ktasSymptom"><input type="hidden" data-f="ktasReason"></div>`; break;
    case 'signature':
      c = `<div class="sigbox"><canvas id="sigCanvas" aria-label="인계자 서명 영역. 손가락이나 펜으로 서명하세요"></canvas><span class="sigph" id="sigPh">여기에 서명하세요</span></div>
           <div class="sigbar"><button type="button" class="nowbtn wide" id="btnSigClear">서명 지우기</button></div>`; break;
  }
  const hint = f.hint ? `<span class="hint">${esc(f.hint)}</span>` : '';
  const wide = f.wide || ['times', 'vitals', 'gcs', 'signature', 'rrn', 'ktasHelper'].includes(f.type);
  return `<div class="field${wide ? ' wide' : ''}" data-wrap="${f.id}">${label}${c}${hint}</div>`;
}
function noticeHTML() {
  return `<div class="notice" role="note"><strong>🔒 개인정보 보호 안내 (실습용)</strong>
    이 앱은 교육용입니다. <b>실제 환자·본인·지인의 개인정보를 입력하지 마세요.</b>
    <ul><li>성명: "환자A", "홍○○"처럼 익명으로 쓰고 「가명/익명 표기」를 체크합니다.</li>
    <li>주민등록번호: 「가상 번호 생성」 버튼을 쓰면 나이·성별에 맞춘 가상 번호가 들어갑니다. 뒷자리는 자동으로 가려집니다.</li>
    <li>주소와 연락처는 가상 정보(예: 010-0000-0000)만 씁니다.</li></ul></div>`;
}
function render() {
  $('#stepTabs').innerHTML = STEPS.map((s, i) =>
    `<button type="button" class="steptab" data-go="${i}"><span class="dot" id="dot_${s.id}"></span><span class="n">${i + 1}</span><span class="t">${s.tab}</span></button>`).join('');
  $('#form').innerHTML = STEPS.map((s, si) => `<section class="step" data-step="${s.id}" aria-labelledby="h_${s.id}">
      <h2 id="h_${s.id}"><span class="stepno">STEP ${si + 1}</span>${s.title}</h2><p class="desc">${s.desc}</p>
      ${s.notice ? noticeHTML() : ''}
      ${s.cards.map((c, ci) => `<div class="card" id="card_${si}_${ci}"><h3>${c.title}</h3><div class="grid">${c.fields.map(fieldHTML).join('')}</div></div>`).join('')}
    </section>`).join('');
}

/* ───────── 상태 ───────── */
let rec = null, step = 0, dirty = false, sig = null;

function blankRecord() { return { id: uid(), createdAt: new Date().toISOString(), updatedAt: null, data: { reportDate: today(), ptAgeUnit: '세' } }; }

function collect() {
  const d = {};
  $$('#form [data-f]').forEach(el => {
    const k = el.dataset.f;
    if (el.dataset.bool) d[k] = el.checked;
    else if (el.type === 'checkbox') { (d[k] ??= []); if (el.checked) d[k].push(el.value); }
    else if (el.type === 'radio') { if (!(k in d)) d[k] = ''; if (el.checked) d[k] = el.value; }
    else d[k] = el.value;
  });
  d.signature = sig ? sig.value : '';
  d._v = 3;   // 데이터 형식 버전 (migrate 참고)
  return d;
}
/* 이전 버전에서 저장한 일지를 새 서식 항목으로 옮김 */
function migrate(d) {
  if (!d || d._v >= 3) return d;
  const map = (k, m) => { if (Array.isArray(d[k])) d[k] = [...new Set(d[k].map(x => m[x] || x))]; };
  map('txAirway', { 'OPA': '기도유지기(airway)', 'NPA': '기도유지기(airway)', 'I-gel/성문외기도기': '성문외 기도유지기', '기관내삽관': '기관삽관(intubation)', '흡인': '흡인기' });
  map('txO2', { '비강캐뉼라': '비관', '단순마스크': '안면마스크' });
  map('txCirc', { 'IV 확보': '정맥로 확보' });
  map('txFix', { '경추보호대': '목뼈', '척추고정판': '척추' });
  map('txWound', { '드레싱': '상처 소독 처치' });
  if (Array.isArray(d.txCpr)) {
    if (d.txCpr.includes('AED')) d.txAed = ['Shock'];
    d.txCpr = d.txCpr.includes('가슴압박') ? '실시' : '';
  }
  if (Array.isArray(d.txEtc)) {
    if (d.txEtc.includes('보온')) d.txWarm = ['온'];
    d.txEtc = d.txEtc.filter(x => x !== '보온').join(', ');
  }
  if (d.txFluidEtc && !d.txFluidCc) d.txNote = [d.txNote, '수액: ' + d.txFluidEtc].filter(Boolean).join('\n');
  if (d.txFluid && Array.isArray(d.txCirc) && !d.txCirc.includes('수액공급')) d.txCirc.push('수액공급');
  if (d.md === '요청') d.md = '연결'; else if (d.md === '미요청') d.md = '미연결';
  delete d.triage; delete d.txFluidEtc;
  d._v = 3;
  return d;
}
function apply(d) {
  migrate(d);
  $$('#form [data-f]').forEach(el => {
    const v = d[el.dataset.f];
    if (el.dataset.bool) el.checked = !!v;
    else if (el.type === 'checkbox') el.checked = Array.isArray(v) && v.includes(el.value);
    else if (el.type === 'radio') { el.checked = v === el.value; el.dataset.was = el.checked ? '1' : ''; }
    else el.value = v ?? '';
  });
  sig && sig.load(d.signature || '');
  refresh();
}

/* ───────── 화면 갱신 ───────── */
function minutes(a, b) {
  if (!a || !b) return null;
  const [ah, am] = a.split(':').map(Number), [bh, bm] = b.split(':').map(Number);
  let m = (bh * 60 + bm) - (ah * 60 + am); if (m < 0) m += 1440; return m;
}
function gcsTotal(d) { const g = ['gcsE', 'gcsV', 'gcsM'].map(k => parseInt(d[k])); return g.every(n => !isNaN(n)) ? g : null; }
const fieldVisible = (f, d) => (!f.cardShow || f.cardShow(d)) && (!f.show || f.show(d));

function refresh() {
  const d = collect();
  // 조건부 표시 (카드 / 필드)
  STEPS.forEach((s, si) => s.cards.forEach((c, ci) => { if (c.show) $(`#card_${si}_${ci}`).hidden = !c.show(d); }));
  FIELDS.forEach(f => { if (f.show) { const w = $(`[data-wrap="${f.id}"]`); if (w) w.hidden = !f.show(d); } });
  // 유형 미선택 안내
  // GCS 배지
  const g = gcsTotal(d), b = $('#gcsBadge');
  if (g) {
    const t = g[0] + g[1] + g[2];
    const lv = t <= 8 ? ['severe', '중증 (≤8)'] : t <= 12 ? ['moderate', '중등도 (9–12)'] : ['mild', '경증 (13–15)'];
    b.className = 'gcsbadge ' + lv[0];
    b.innerHTML = `GCS <b>${t}</b><small>E${g[0]} V${g[1]} M${g[2]} · ${lv[1]}</small>`;
  } else { b.className = 'gcsbadge'; b.innerHTML = 'GCS <b>–</b><small>세 항목을 모두 선택하세요</small>'; }
  // 소요시간
  const durs = [['출동→현장 도착', 'tDispatch', 'tArrive'], ['현장 활동', 'tArrive', 'tDepart'], ['이송 소요', 'tDepart', 'tHospital'], ['신고→병원 도착', 'tCall', 'tHospital']];
  $('#durs').innerHTML = durs.map(([t, a, c]) => { const m = minutes(d[a], d[c]); return `<span class="dur">${t}<b>${m == null ? '–' : m + '분'}</b></span>`; }).join('');
  // 활력징후 이상값
  $$('td[data-abn]').forEach(td => {
    const c = VITALS.find(x => x.k === td.dataset.abn), val = parseFloat($('input', td).value);
    td.classList.toggle('abn', !isNaN(val) && c.abn(val));
  });
  // 주민번호 숫자만
  ['rrnFront', 'rrnSex'].forEach(k => { const el = $('#f_' + k); if (/\D/.test(el.value)) el.value = el.value.replace(/\D/g, ''); });
  $('#sigPh').hidden = !!(sig && sig.value);
  updateDots(d);
  $('#subTitle').textContent = [d.studentName, d.ptName, d.chiefComplaint].filter(Boolean).join(' · ').slice(0, 60) || '새 일지';
  return d;
}
function stepStatus(s, d) {
  const fs = FIELDS.filter(f => f.step === s.id && !f.id.startsWith('_') && fieldVisible(f, d));
  const req = fs.filter(f => f.required);
  let any = fs.some(f => !isEmpty(d[f.id]) && !['reportDate', 'ptAgeUnit'].includes(f.id));
  if (s.id === 'dispatch') any = any || TIMES.some(t => d[t.id]);
  if (s.id === 'assess') any = any || VITALS.some(v => d['v1_' + v.k] || d['v2_' + v.k]);
  if (s.id === 'transport') any = any || !!d.signature;
  if (req.length && req.every(f => !isEmpty(d[f.id])) && (s.id !== 'dispatch' || d.tCall)) return 'done';
  if (!req.length && any) return 'done';
  return any ? 'partial' : '';
}
function updateDots(d) {
  let done = 0;
  STEPS.forEach(s => { const st = stepStatus(s, d); $('#dot_' + s.id).className = 'dot ' + st; if (st === 'done') done++; });
  $('#progressBar').style.width = Math.round(done / STEPS.length * 100) + '%';
}

/* ───────── 검토 (누락·확인 항목) ───────── */
function issuesOf(d) {
  const out = [], tab = id => STEPS.find(s => s.id === id).tab;
  FIELDS.forEach(f => { if (f.required && fieldVisible(f, d) && isEmpty(d[f.id])) out.push({ lv: 'err', step: f.step, id: f.id, msg: `[${tab(f.step)}] ${f.label} 미입력` }); });
  if (!d.tCall) out.push({ lv: 'err', step: 'dispatch', id: '_times', msg: '[출동/시간] 신고 일시 미입력' });
  if (!VITALS.some(v => v.k !== 'time' && d['v1_' + v.k])) out.push({ lv: 'err', step: 'assess', id: '_vitals', msg: '[환자평가] 1차 활력징후 미입력' });
  let prev = null, prevL = '';
  TIMES.forEach(t => { const v = d[t.id]; if (!v) return; if (prev && v < prev && !(prev > '20:00' && v < '04:00')) out.push({ lv: 'warn', step: 'dispatch', id: '_times', msg: `[출동/시간] ${t.label}(${v})가 ${prevL}(${prev})보다 빠릅니다` }); prev = v; prevL = t.label; });
  if (d.category === '질병' && isEmpty(d.pmh)) out.push({ lv: 'warn', step: 'type', id: 'pmh', msg: '[유형/증상] 병력 미선택 (없으면 「없음」 선택)' });
  if (d.category === '질병' && isEmpty(d.symptoms)) out.push({ lv: 'warn', step: 'type', id: 'symptoms', msg: '[유형/증상] 주증상 미선택' });
  if (d.category === '질병외(외상)' && isEmpty(d.mechanism)) out.push({ lv: 'warn', step: 'type', id: 'mechanism', msg: '[유형/증상] 손상기전 미선택' });
  if (d.category === '질병외(외상)' && isEmpty(d.injSite)) out.push({ lv: 'warn', step: 'type', id: 'injSite', msg: '[유형/증상] 손상 부위 미선택' });
  if (d.avpu && d.avpu !== 'A' && !gcsTotal(d)) out.push({ lv: 'warn', step: 'assess', id: '_gcs', msg: '[환자평가] 의식 저하(V/P/U) — GCS 평가 권장' });
  if (d.v1_sbp && d.v1_dbp && +d.v1_dbp >= +d.v1_sbp) out.push({ lv: 'warn', step: 'assess', id: '_vitals', msg: '[환자평가] 1차 이완기 혈압이 수축기 이상입니다' });
  if (has(d, 'symptoms', '심정지') && !d.txCpr) out.push({ lv: 'warn', step: 'treat', id: 'txCpr', msg: '[응급처치] 심정지 — CPR 실시·거부·DNR·유보 중 하나를 고르세요' });
  if ((d.txO2 || []).length && !d.txO2Flow) out.push({ lv: 'warn', step: 'treat', id: 'txO2Flow', msg: '[응급처치] 산소 유량(L/min) 미입력' });
  if (has(d, 'txAed', 'Shock') && !d.txAedShocks) out.push({ lv: 'warn', step: 'treat', id: 'txAedShocks', msg: '[응급처치] 제세동(Shock) 횟수 미입력' });
  if (has(d, 'txCirc', '약물투여') && !d.txDrug) out.push({ lv: 'warn', step: 'treat', id: 'txDrug', msg: '[응급처치] 투여 약물 미입력' });
  if (d.md === '연결' && isEmpty(d.mdTx) && isEmpty(d.mdDrug) && isEmpty(d.mdOther) && !d.mdContent) out.push({ lv: 'warn', step: 'treat', id: 'mdTx', msg: '[응급처치] 의료지도 내용 미선택' });
  if (d.md === '연결' && !d.mdDoctor) out.push({ lv: 'warn', step: 'treat', id: 'mdDoctor', msg: '[응급처치] 의료지도 의사 성명 미입력' });
  if (d.ktas === '1' && d.avpu === 'A' && !d.ktasSymptom) out.push({ lv: 'warn', step: 'assess', id: 'ktas', msg: '[환자평가] LEVEL 1인데 의식이 명료(A)합니다 — 분류 근거를 확인하세요' });
  if (d.transported === '이송' && !d.hospital) out.push({ lv: 'warn', step: 'transport', id: 'hospital', msg: '[소견/이송] 이송 병원명 미입력' });
  if (d.transported === '이송' && !d.tHospital) out.push({ lv: 'warn', step: 'dispatch', id: '_times', msg: '[출동/시간] 이송했으나 병원 도착 시각이 없습니다' });
  if (d.transported === '미이송' && !d.noTxReason) out.push({ lv: 'warn', step: 'transport', id: 'noTxReason', msg: '[소견/이송] 미이송 사유 미선택' });
  if (d.transported === '이송' && !d.signature) out.push({ lv: 'warn', step: 'transport', id: '_sign', msg: '[소견/이송] 인계자 서명 없음' });
  // 개인정보 점검
  const rrnRe = /\d{6}\s*-?\s*[1-8]\d{6}/;
  FIELDS.forEach(f => { const v = d[f.id]; if (typeof v === 'string' && rrnRe.test(v)) out.push({ lv: 'err', step: f.step, id: f.id, msg: `[개인정보] ${f.label}에 주민등록번호 형태의 13자리 숫자가 있습니다. 삭제하세요` }); });
  if (d.guardianPhone && /01[016789]-?\d{3,4}-?\d{4}/.test(d.guardianPhone) && !/0000/.test(d.guardianPhone))
    out.push({ lv: 'warn', step: 'patient', id: 'guardianPhone', msg: '[개인정보] 실제 번호 대신 가상 번호(010-0000-0000)를 쓰세요' });
  if (d.ptName && !d.ptAnon) out.push({ lv: 'warn', step: 'patient', id: 'ptAnon', msg: '[개인정보] 성명을 가명/익명으로 썼다면 「가명/익명 표기」를 체크하세요' });
  return out;
}

/* ───────── 단계 이동 ───────── */
function go(i, focusId) {
  step = Math.max(0, Math.min(STEPS.length - 1, i));
  $$('.step').forEach((s, k) => s.classList.toggle('active', k === step));
  $$('.steptab').forEach((t, k) => { if (k === step) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current'); });
  $('.steptab[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  $('#btnPrev').disabled = step === 0;
  $('#btnNext').textContent = step === STEPS.length - 1 ? '미리보기 ▶' : '다음 ▶';
  if (STEPS[step].id === 'transport') requestAnimationFrame(() => sig.resize());
  refresh();
  if (focusId) {
    const w = $(`[data-wrap="${focusId}"]`);
    if (w) {
      w.scrollIntoView({ block: 'center', behavior: 'smooth' });
      w.classList.add('missing'); setTimeout(() => w.classList.remove('missing'), 2600);
      const el = $('input,select,textarea', w); el && el.focus({ preventScroll: true });
    }
  } else window.scrollTo({ top: 0, behavior: 'smooth' });
  persistDraft();
}

/* ───────── 저장 ───────── */
let draftTimer;
function writeDraft() {
  rec.data = collect();
  try { localStorage.setItem(KEY_DRAFT, JSON.stringify({ rec, step })); } catch { /* 공간 부족 */ }
}
function persistDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    writeDraft();
    const s = $('#saveState'); s.textContent = '자동 임시저장 ' + nowHM(); s.classList.add('on');
  }, 350);
}
function saveRecord() {
  rec.data = collect(); rec.updatedAt = new Date().toISOString();
  const all = loadRecords(), i = all.findIndex(r => r.id === rec.id), copy = JSON.parse(JSON.stringify(rec));
  if (i >= 0) all[i] = copy; else all.unshift(copy);
  if (!saveRecords(all)) return;
  dirty = false; persistDraft(); updateCount();
  const n = issuesOf(rec.data).filter(x => x.lv === 'err').length;
  toast(n ? `목록에 저장됨 · 필수 항목 ${n}개 미입력` : '목록에 저장되었습니다 ✓');
}
function newRecord(ask = true) {
  if (ask && dirty && !confirm('목록에 저장하지 않은 내용이 있습니다. 새 일지를 시작할까요?')) return;
  rec = blankRecord(); dirty = false; apply(rec.data); go(0);
}
function openRecord(id) {
  const r = loadRecords().find(x => x.id === id); if (!r) return;
  if (dirty && !confirm('목록에 저장하지 않은 내용이 있습니다. 다른 일지를 열까요?')) return;
  rec = JSON.parse(JSON.stringify(r)); dirty = false; apply(rec.data); $('#listDlg').close(); go(0); toast('일지를 불러왔습니다');
}
const fileBase = d => `구급활동일지_${d.studentId || '학번'}_${d.studentName || '이름'}_${d.reportDate || today()}`.replace(/[\\/:*?"<>|\s]/g, '');
function exportOne() { rec.data = collect(); download(fileBase(rec.data) + '.json', JSON.stringify({ format: 'ems119-log', version: 2, records: [rec] }, null, 2), 'application/json'); }

/* ───────── 목록 ───────── */
function updateCount() { const n = loadRecords().length; $('#recCount').textContent = n ? n : ''; }
function renderList() {
  const all = loadRecords();
  $('#recList').innerHTML = all.length ? all.map(r => {
    const d = r.data || {}, miss = issuesOf(d).filter(x => x.lv === 'err').length;
    return `<li class="rec"><div class="info"><b>${esc(d.studentName || '(작성자 없음)')}</b> <span class="meta">${esc(d.studentId || '')}</span>${d.ktas ? `<span class="tag">LEVEL ${esc(d.ktas)}</span>` : ''}
      <div>${esc(d.chiefComplaint || '(주호소 없음)')}</div>
      <div class="meta">신고 ${esc(d.reportDate || '-')} · 수정 ${r.updatedAt ? new Date(r.updatedAt).toLocaleString('ko-KR') : '-'} · ${miss ? `필수 ${miss}개 미입력` : '필수 완료'}</div></div>
      <button type="button" class="btn primary" data-open="${r.id}">열기</button>
      <button type="button" class="btn" data-del="${r.id}">삭제</button></li>`;
  }).join('') : `<li class="empty">저장된 일지가 없습니다.</li>`;
}
function exportCsv() {
  const all = loadRecords(); if (!all.length) return toast('저장된 일지가 없습니다');
  const cols = [];
  FIELDS.forEach(f => {
    if (f.type === 'times') TIMES.forEach(t => cols.push([t.id, t.label]));
    else if (f.type === 'rrn') cols.push(['_rrn', '주민등록번호(가상)']);
    else if (f.type === 'gcs') { Object.entries(GCS).forEach(([k, g]) => cols.push([k, 'GCS ' + g.t])); cols.push(['_gcs', 'GCS 총점']); }
    else if (f.type === 'vitals') [1, 2].forEach(n => VITALS.forEach(v => cols.push([`v${n}_${v.k}`, `${n}차 ${v.t}`])));
    else if (f.type === 'signature') cols.push(['_sign', '인계자 서명']);
    else if (f.type === 'ktasHelper') cols.push(['ktasAge', 'Pre-KTAS 성인/소아'], ['ktasSymptom', 'Pre-KTAS 주증상'], ['ktasReason', 'Pre-KTAS 근거']);
    else cols.push([f.id, f.label || f.id]);
  });
  const val = (d, k) => {
    if (k === '_rrn') return d.rrnFront ? `${d.rrnFront}-${d.rrnSex || '*'}******` : '';
    if (k === '_gcs') { const g = gcsTotal(d); return g ? g[0] + g[1] + g[2] : ''; }
    if (k === '_sign') return d.signature ? '서명 있음' : '';
    const v = d[k]; return Array.isArray(v) ? v.join('; ') : v === true ? 'O' : v === false ? '' : (v ?? '');
  };
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const lines = [['저장일시', ...cols.map(c => c[1])].map(q).join(',')];
  all.forEach(r => lines.push([r.updatedAt ? new Date(r.updatedAt).toLocaleString('ko-KR') : '', ...cols.map(c => val(r.data || {}, c[0]))].map(q).join(',')));
  download(`구급활동일지_전체_${today()}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
}
function importFiles(files) {
  const all = loadRecords(); let added = 0, updated = 0, pending = files.length;
  [...files].forEach(file => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const j = JSON.parse(fr.result);
        const list = Array.isArray(j) ? j : Array.isArray(j.records) ? j.records : [j];
        list.forEach(r => {
          if (!r || typeof r !== 'object' || !r.data || typeof r.data !== 'object') return;
          if (r.data.signature && !/^data:image\/png;base64,/.test(r.data.signature)) r.data.signature = '';
          r.id = String(r.id || uid());
          const i = all.findIndex(x => x.id === r.id);
          if (i >= 0) { all[i] = r; updated++; } else { all.push(r); added++; }
        });
      } catch { toast(`${file.name}: 읽을 수 없는 파일`); }
      if (--pending === 0) { saveRecords(all); updateCount(); renderList(); toast(`가져오기 완료 · 새 ${added}건, 갱신 ${updated}건`); }
    };
    fr.readAsText(file);
  });
}

/* ───────── 미리보기 & 인쇄 ───────── */
function openPreview() {
  const d = collect(); rec.data = d;
  const iss = issuesOf(d);
  $('#pvIssues').innerHTML = iss.length
    ? `<details ${iss.some(x => x.lv === 'err') ? 'open' : ''}><summary>누락·확인 항목 ${iss.length}개 (필수 ${iss.filter(x => x.lv === 'err').length}) — 눌러서 해당 칸으로 이동</summary><ul class="issues">${iss.map(x => `<li><button type="button" data-jump="${x.step}" data-fid="${x.id}"><span class="lv ${x.lv}">${x.lv === 'err' ? '필수' : '확인'}</span>${esc(x.msg)}</button></li>`).join('')}</ul></details>`
    : `<div class="okbox">✓ 필수 항목이 모두 입력되었습니다.</div>`;
  $('#pvSheet').innerHTML = EMS.buildSheet(d);
  $('#previewDlg').showModal();
  fitPreview();
}
function fitPreview() {
  const host = $('#pvSheet'), sheet = $('.sheet', host); if (!sheet) return;
  sheet.style.zoom = 1;
  const z = Math.min(1, (host.clientWidth - 8) / sheet.offsetWidth);
  sheet.style.zoom = z;
}
/* PDF 파일로 바로 저장 — 인쇄 창을 거치지 않아 휴대폰 다크 모드에도 하얗게 나옴. 안 되는 브라우저면 인쇄 창으로 */
let pdfBusy = false;
async function savePdf() {
  if (pdfBusy) return;
  pdfBusy = true;
  const btn = $('#pvPdf'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'PDF 만드는 중…';
  try {
    const d = collect();
    const blob = await EMS.sheetToPdf(EMS.buildSheet(d));
    download(fileBase(d) + '.pdf', blob, 'application/pdf');
    toast('PDF 파일을 저장했습니다 (다운로드 폴더)');
  } catch (e) {
    console.warn('PDF 직접 저장 실패 → 인쇄 창 사용', e);
    toast('이 브라우저에서는 인쇄 창으로 저장합니다');
    printSheet();
  } finally {
    pdfBusy = false; btn.disabled = false; btn.textContent = label;
  }
}

function printSheet() {
  $('#printHost').innerHTML = EMS.buildSheet(collect());
  const imgs = $$('#printHost img');
  // 미리보기 창이 열린 채 인쇄하면 창 뒤의 어두운 막(backdrop)이 PDF에 검게 찍힘 → 창을 닫고 인쇄한 뒤 다시 엶
  const pv = $('#previewDlg'), reopen = pv.open;
  Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
    if (reopen) pv.close();
    document.documentElement.classList.add('printing');
    const done = () => {
      document.documentElement.classList.remove('printing');
      if (reopen && !pv.open) { pv.showModal(); fitPreview(); }
    };
    window.addEventListener('afterprint', done, { once: true });
    setTimeout(() => window.print(), 50);
  });
}

/* ───────── 가상 주민번호 · 템플릿 ───────── */
function fakeRrn() {
  const d = collect(), now = new Date();
  let age = parseInt(d.ptAge); if (d.ptAgeUnit === '개월' && !isNaN(age)) age = Math.floor(age / 12);
  const y = !isNaN(age) ? now.getFullYear() - age : 1960 + Math.floor(Math.random() * 50);
  const m = 1 + Math.floor(Math.random() * 12), dd = 1 + Math.floor(Math.random() * 28);
  const male = d.ptSex ? d.ptSex === '남' : Math.random() < .5;
  let code = y >= 2000 ? (male ? 3 : 4) : (male ? 1 : 2); if (d.foreigner === '외국인') code += 4;
  $('#f_rrnFront').value = String(y).slice(2) + pad(m) + pad(dd);
  $('#f_rrnSex').value = code;
  onChange(); toast('실습용 가상 번호를 생성했습니다');
}
function insertTemplate(name) {
  const ta = $('#f_impression'), text = EMS.TEMPLATES[name](collect());
  const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? ta.value.length;
  const before = ta.value.slice(0, s), after = ta.value.slice(e);
  const pre = before && !before.endsWith('\n') ? '\n\n' : '';
  ta.value = before + pre + text + '\n' + after;
  const caret = (before + pre).length + text.indexOf(': ') + 2;
  ta.focus(); ta.setSelectionRange(caret, caret);
  onChange();
}

/* ───────── 예시 사례 (가상) ───────── */
function loadSample() {
  if (dirty && !confirm('지금 작성 중인 내용을 예시 사례로 바꿀까요? (목록에 저장된 일지는 그대로 남습니다)')) return;
  rec = blankRecord();
  rec.data = {
    unitName: '실습119안전센터 구급대', studentId: '20260001', studentName: '홍길동(예시)', reportDate: today(),
    tCall: '14:02', tDispatch: '14:03', tArrive: '14:11', tContact: '14:12', tDepart: '14:24', tHospital: '14:38', tReturn: '15:10',
    place: '집', placeAddr: '실습시 교육구 구급로 119 (가상)',
    ptName: '환자A', ptAnon: true, ptSex: '남', ptAge: '64', ptAgeUnit: '세', ptJob: '자영업', foreigner: '내국인', rrnFront: '620315', rrnSex: '1',
    guardianRel: '배우자', guardianPhone: '010-0000-0000',
    category: '질병', chiefComplaint: '30분 전부터 시작된 쥐어짜는 듯한 흉통, 왼팔로 방사, 식은땀', onsetTime: '13:30',
    pmh: ['고혈압', '당뇨'], meds: '암로디핀, 메트포르민', symptoms: ['흉통', '호흡곤란', '오심/구토'],
    avpu: 'A', gcsE: '4', gcsV: '5', gcsM: '6', pupilLSize: '3', pupilLRef: '정상', pupilRSize: '3', pupilRRef: '정상',
    v1_time: '14:13', v1_sbp: '152', v1_dbp: '94', v1_hr: '108', v1_rr: '24', v1_bt: '36.6', v1_spo2: '92', v1_bst: '168',
    v2_time: '14:30', v2_sbp: '142', v2_dbp: '88', v2_hr: '96', v2_rr: '20', v2_bt: '36.6', v2_spo2: '97',
    ktas: '2', ktasAge: '성인', ktasSymptom: '003 흉통 (심장성)', ktasReason: '심장성 흉통 (증상별 2차)',
    txO2: ['비관'], txO2Flow: '4', txEcg: true, txCirc: ['약물투여'], txDrug: '아스피린 300 mg 경구(씹어서)',
    txEtc: '체위 유지(반좌위), 심리적 지지',
    txNote: '14:14 비관 4 L/min 산소 투여 → 14:30 SpO₂ 97%\n14:18 의료지도 후 아스피린 300 mg 씹어서 복용',
    md: '연결', mdTime: '14:16', mdMethod: '휴대전화(음성)', mdOrg: '병원', mdHospital: '가상대학교병원',
    mdDoctor: '응급의학과 ○○○', mdDrug: ['기타'], mdOther: ['병원선정'], mdContent: '아스피린 300 mg 저작 투여 지도. 권역응급의료센터 이송.',
    impression: '[SAMPLE]\nS (증상/징후): 쥐어짜는 흉통, 왼팔 방사, 발한\nA (알레르기): 없음\nM (복용약물): 암로디핀, 메트포르민\nP (과거력): 고혈압, 당뇨\nL (마지막 식사): 12:30 점심\nE (발생 전 상황): 계단 오른 뒤 발생\n\n[OPQRST]\nO: 13:30 갑자기\nP: 휴식해도 지속\nQ: 쥐어짜는 듯함\nR: 앞가슴 → 왼팔\nS: 8/10\nT: 30분 이상 지속\n\n평가: 급성관상동맥증후군(ACS) 의심.',
    transported: '이송', hospital: '가상대학교병원 권역응급의료센터', retransfer: '없음',
    crew1: '김○○', crew2: '이○○', driver: '박○○', receiverRole: '의사', receiverName: '응급의학과 ○○○',
  };
  dirty = true; apply(rec.data); go(0); toast('예시 사례를 불러왔습니다 (가상)');
}

/* ───────── 이벤트 ───────── */
function onChange() { dirty = true; refresh(); persistDraft(); }
function bind() {
  const form = $('#form');
  form.addEventListener('input', onChange);
  form.addEventListener('change', e => {
    const el = e.target, f = EMS.FIELDS.find(x => x.id === el.dataset.f);
    if (f && f.exclusive && el.type === 'checkbox' && el.checked) {   // 「없음」·「미상」은 단독 선택
      const excl = f.exclusive.includes(el.value);
      $$(`input[name="f_${f.id}"]`).forEach(o => { if (o !== el && (excl || f.exclusive.includes(o.value))) o.checked = false; });
    }
    onChange();
  });
  form.addEventListener('click', e => {
    const t = e.target;
    if (t.type === 'radio') {   // 다시 누르면 선택 해제
      if (t.dataset.was === '1') { t.checked = false; t.dataset.was = ''; onChange(); }
      else { $$(`input[name="${t.name}"]`).forEach(r => r.dataset.was = ''); t.dataset.was = '1'; }
      return;
    }
    const nb = t.closest('[data-now]'); if (nb) { $('#f_' + nb.dataset.now).value = nowHM(); onChange(); return; }
    const tp = t.closest('[data-tpl]'); if (tp) return insertTemplate(tp.dataset.tpl);
    if (t.closest('#btnFakeRrn')) return fakeRrn();
    if (t.closest('#btnKtas')) return ktasHelper.open();
    if (t.closest('#btnSigClear')) { if (!sig.value || confirm('서명을 지울까요?')) sig.clear(); return; }
  });
  $('#stepTabs').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
  $('#btnPrev').onclick = () => go(step - 1);
  $('#btnNext').onclick = () => step === STEPS.length - 1 ? openPreview() : go(step + 1);
  $('#btnSave').onclick = saveRecord;
  $('#btnPreview').onclick = openPreview;
  $('#btnList').onclick = () => { renderList(); $('#listDlg').showModal(); };
  $('#btnCloseList').onclick = () => $('#listDlg').close();
  $('#btnNew').onclick = () => { $('#listDlg').close(); newRecord(); };
  $('#btnSample').onclick = () => { $('#listDlg').close(); loadSample(); };
  $('#btnExportOne').onclick = exportOne;
  $('#btnExportAll').onclick = () => {
    const all = loadRecords(); if (!all.length) return toast('저장된 일지가 없습니다');
    download(`구급활동일지_전체_${today()}.json`, JSON.stringify({ format: 'ems119-log', version: 2, records: all }, null, 2), 'application/json');
  };
  $('#btnExportCsv').onclick = exportCsv;
  $('#btnImport').onclick = () => $('#importFile').click();
  $('#importFile').onchange = e => { if (e.target.files.length) importFiles(e.target.files); e.target.value = ''; };
  $('#recList').addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) return openRecord(o.dataset.open);
    const del = e.target.closest('[data-del]'); if (!del) return;
    const all = loadRecords(), r = all.find(x => x.id === del.dataset.del);
    if (!confirm(`"${r?.data?.studentName || '작성자 없음'} · ${r?.data?.chiefComplaint || ''}" 일지를 삭제할까요? 되돌릴 수 없습니다.`)) return;
    saveRecords(all.filter(x => x.id !== del.dataset.del)); updateCount(); renderList(); toast('삭제했습니다');
  });
  $('#pvPrint').onclick = printSheet;
  $('#pvPdf').onclick = savePdf;
  $('#pvSave').onclick = saveRecord;
  $('#pvClose').onclick = () => $('#previewDlg').close();
  $('#pvIssues').addEventListener('click', e => {
    const j = e.target.closest('[data-jump]'); if (!j) return;
    $('#previewDlg').close(); go(STEPS.findIndex(s => s.id === j.dataset.jump), j.dataset.fid);
  });
  window.addEventListener('resize', () => { if ($('#previewDlg').open) fitPreview(); });
  $('#btnTheme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  window.addEventListener('beforeunload', writeDraft);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') writeDraft(); });
  form.addEventListener('wheel', e => { if (e.target.type === 'number' && document.activeElement === e.target) e.target.blur(); }, { passive: true });
}
function setTheme(t) {
  document.documentElement.dataset.theme = t; localStorage.setItem(KEY_THEME, t);
  $('#btnTheme').textContent = t === 'dark' ? '☀ 라이트' : '☾ 다크';
  $('meta[name=theme-color]').content = t === 'dark' ? '#0a0d12' : '#ffffff';
}

/* ───────── 시작 ───────── */
render();
sig = EMS.Signature($('#sigCanvas'), () => onChange());
const ktasHelper = EMS.KtasHelper({
  getData: collect,
  onApply: r => {
    $$('input[name="f_ktas"]').forEach(el => { el.checked = el.value === r.level; el.dataset.was = el.checked ? '1' : ''; });
    $('[data-f="ktasAge"]').value = r.age;
    $('[data-f="ktasSymptom"]').value = r.symptom;
    $('[data-f="ktasReason"]').value = r.reason;
    onChange(); toast(`환자분류 LEVEL ${r.level} (${EMS.KTAS_LEVELS[r.level]}) 적용`);
  },
});
bind();
setTheme(localStorage.getItem(KEY_THEME) || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
try {
  const dr = JSON.parse(localStorage.getItem(KEY_DRAFT));
  if (dr && dr.rec && dr.rec.data) {
    rec = dr.rec; apply(rec.data);
    const saved = loadRecords().find(r => r.id === rec.id);
    dirty = !saved || JSON.stringify(saved.data) !== JSON.stringify(rec.data);
    go(dr.step || 0);
    $('#saveState').textContent = '임시저장 복원됨';
  } else newRecord(false);
} catch { newRecord(false); }
updateCount();
})();
