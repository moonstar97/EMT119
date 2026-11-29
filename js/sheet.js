/* A4 구급활동일지 표 양식 생성 — 미리보기와 인쇄에 공통 사용 */
window.EMS = window.EMS || {};

(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const O = EMS.OPT;

  /* 모든 선택지를 보여주고 선택된 것만 ■ 표시 (법정 서식 방식) */
  function boxes(options, value, extra) {
    const sel = Array.isArray(value) ? value : [value];
    return options.filter(o => o !== '').map(o =>
      `<span class="bx${sel.includes(o) ? ' on' : ''}">${sel.includes(o) ? '■' : '□'}${esc(o)}</span>`
    ).join('') + (extra ? ` <u>${esc(extra)}</u>` : '');
  }
  const v = x => esc(x || '');
  const has = (d, k, x) => EMS.has(d, k, x);
  const isEmptyArr = a => !Array.isArray(a) || !a.length;
  const line = x => x ? esc(x) : '<span class="blank"></span>';

  function gcsText(d) {
    const g = ['gcsE', 'gcsV', 'gcsM'].map(k => parseInt(d[k]));
    return g.every(n => !isNaN(n)) ? `E${g[0]} V${g[1]} M${g[2]} = <b>${g[0] + g[1] + g[2]}</b>점` : 'E( ) V( ) M( ) = (&nbsp;&nbsp;)점';
  }

  EMS.buildSheet = function (d) {
    const T = EMS.TIMES;
    const vit = n => EMS.VITALS.map(c => {
      const val = d[`v${n}_${c.k}`];
      const abn = c.abn && val !== '' && val != null && c.abn(parseFloat(val));
      return `<td class="${abn ? 'abn' : ''}">${v(val)}</td>`;
    }).join('');
    const age = d.ptAge ? `${esc(d.ptAge)}${esc(d.ptAgeUnit || '세')}` : '';
    const rrn = d.rrnFront ? `${esc(d.rrnFront)}-${esc(d.rrnSex || '*')}******` : '';
    const name = d.ptName ? `${esc(d.ptName)}${d.ptAnon ? ' <small>(가명)</small>' : ''}` : '';

    return `
<div class="sheet">
  <div class="sh-top">
    <div class="sh-form">별지 제5호서식 항목 기준 · 교육 실습용</div>
    <h1>구 급 활 동 일 지</h1>
    <table class="sh-meta"><tr>
      <th>출동대명</th><td>${v(d.unitName)}</td>
      <th>학번</th><td>${v(d.studentId)}</td>
      <th>작성자</th><td>${v(d.studentName)}</td>
    </tr></table>
  </div>

  <table class="sh">
    <colgroup><col style="width:13%"><col></colgroup>
    <tr><th rowspan="3" class="sec">출동<br>정보</th>
      <td><table class="in times"><tr><th>신고 일자</th>${T.map(t => `<th>${t.label}</th>`).join('')}</tr>
        <tr><td>${v(d.reportDate)}</td>${T.map(t => `<td>${v(d[t.id])}</td>`).join('')}</tr></table></td></tr>
    <tr><td><b class="lb">발생 장소</b>${boxes(O.place, d.place, d.place === '기타' ? d.placeEtc : '')}</td></tr>
    <tr><td><b class="lb">상세 위치</b>${line(d.placeAddr)}</td></tr>

    <tr><th rowspan="2" class="sec">환자<br>정보</th>
      <td><table class="in"><tr><th>성명</th><td>${name}</td><th>성별</th><td>${boxes(['남', '여'], d.ptSex)}</td><th>나이</th><td>${age}</td><th>주민번호(가상)</th><td>${rrn}</td></tr></table></td></tr>
    <tr><td><table class="in"><tr><th>직업</th><td>${v(d.ptJob)}</td><th>국적</th><td>${boxes(['내국인', '외국인'], d.foreigner, d.foreigner === '외국인' ? d.nationality : '')}</td><th>보호자</th><td>${v(d.guardianRel)} ${v(d.guardianPhone)}</td></tr></table></td></tr>

    <tr><th rowspan="4" class="sec">발생<br>유형<br>·<br>증상</th>
      <td><b class="lb">구분</b>${boxes(['질병', '질병외(외상)'], d.category)} <span class="sp"></span><b class="lb">발병 시각</b>${v(d.onsetTime)}
        <div class="cc"><b class="lb">주호소</b>${line(d.chiefComplaint)}</div></td></tr>
    <tr><td><b class="lb">병력</b>${boxes(O.pmh, d.pmh, d.pmhEtc)}<div><b class="lb">복용약물</b>${line(d.meds)}</div></td></tr>
    <tr><td><b class="lb">주증상</b>${boxes(O.symptom, d.symptoms, d.symptomEtc)}</td></tr>
    <tr><td><b class="lb">손상기전</b>${boxes(O.mechanism, d.mechanism)}${EMS.has(d, 'mechanism', '교통사고') ? ` (${v(d.trafficRole)})` : ''} ${d.mechanismNote ? `<u>${v(d.mechanismNote)}</u>` : ''}
        <div><b class="lb">손상 부위</b>${boxes(O.site, d.injSite)}</div>
        <div><b class="lb">손상 형태</b>${boxes(O.injForm, d.injForm, d.injNote)}</div></td></tr>

    <tr><th rowspan="3" class="sec">환자<br>평가</th>
      <td><b class="lb">의식</b>${boxes(['A', 'V', 'P', 'U'], d.avpu)} <span class="sp"></span><b class="lb">GCS</b>${gcsText(d)}
        <span class="sp"></span><b class="lb">동공</b>좌 ${v(d.pupilLSize) || '&nbsp;&nbsp;'}mm ${v(d.pupilLRef)} / 우 ${v(d.pupilRSize) || '&nbsp;&nbsp;'}mm ${v(d.pupilRRef)}</td></tr>
    <tr><td><table class="in vit"><tr><th>구분</th>${EMS.VITALS.map(c => `<th>${c.t}${c.u ? `<br><small>${c.u}</small>` : ''}</th>`).join('')}</tr>
        <tr><th>1차</th>${vit(1)}</tr><tr><th>2차</th>${vit(2)}</tr></table></td></tr>
    <tr><td><b class="lb">환자분류</b>${O.ktas.map(n => boxes([`LEVEL ${n}`], d.ktas === n ? `LEVEL ${n}` : '')).join(' ')} (${boxes(['사망추정'], d.ktasDead ? '사망추정' : '')})
        ${d.ktasSymptom ? `<div class="kt"><b class="lb">Pre-KTAS 근거</b>${v(d.ktasAge)} · ${v(d.ktasSymptom)} — ${v(d.ktasReason)}</div>` : ''}</td></tr>

    <tr><th rowspan="6" class="sec">응급<br>처치</th>
      <td><b class="lb">■ 기도확보</b>${boxes(O.airway, d.txAirway, d.txAirwayNote)}</td></tr>
    <tr><td><b class="lb">■ 산소투여</b>${v(d.txO2Flow) || '&nbsp;&nbsp;&nbsp;'} L/min (${boxes(O.o2, d.txO2, has(d, 'txO2', '기타') ? d.txO2Etc : '')})</td></tr>
    <tr><td><b class="lb">■ CPR</b>(${boxes(O.cpr, d.txCpr)}) <span class="sp"></span>${boxes(['ECG'], d.txEcg ? 'ECG' : '')}
        <span class="sp"></span><b class="lb">■ AED</b>(${boxes(O.aed, d.txAed)})${has(d, 'txAed', 'Shock') ? ` ${v(d.txAedShocks) || '&nbsp;&nbsp;'}회` : ''}
        <span class="sp"></span>${boxes(['기타'], d.txCprEtc ? '기타' : '', d.txCprEtc)}</td></tr>
    <tr><td><b class="lb">■ 순환보조</b>(${boxes(['정맥로 확보'], d.txCirc)} ${boxes(['수액공급'], d.txCirc)} ${v(d.txFluid)} ${v(d.txFluidCc) || '&nbsp;&nbsp;&nbsp;'}cc) ${boxes(['약물투여'], d.txCirc, d.txDrug)}
        <span class="sp"></span><b class="lb">■ 고정</b>(${boxes(O.fix, d.txFix)})</td></tr>
    <tr><td><b class="lb">■ 상처처치</b>(${boxes(O.wound, d.txWound)}) <span class="sp"></span>${boxes(['분만'], d.txBirth ? '분만' : '')}(출산 시간 ${v(d.txBirthTime) || '&nbsp;&nbsp;:&nbsp;&nbsp;'})
        <span class="sp"></span>${boxes(['보온'], (d.txWarm || []).length ? '보온' : '')}(${boxes(O.warm, d.txWarm)})
        ${d.txEtc ? `<span class="sp"></span><b class="lb">그 밖의 처치</b>${v(d.txEtc)}` : ''}</td></tr>
    <tr><td><b class="lb">처치 기록</b>${line(d.txNote)}</td></tr>

    <tr><th rowspan="3" class="sec">의료<br>지도</th>
      <td><b class="lb">의료지도</b>${boxes(['연결', '미연결'], d.md)} <span class="sp"></span><b class="lb">요청시간</b>${v(d.mdTime) || '&nbsp;&nbsp;:&nbsp;&nbsp;'}
        <span class="sp"></span><b class="lb">요청방법</b>${boxes(O.mdMethod, d.mdMethod)}</td></tr>
    <tr><td><b class="lb">의료지도 기관</b>${boxes(O.mdOrg, d.mdOrg)} ${v(d.mdHospital)} <span class="sp"></span><b class="lb">의료지도 의사</b>${v(d.mdDoctor)}</td></tr>
    <tr><td><b class="lb">지도 내용</b>${boxes(['응급처치'], isEmptyArr(d.mdTx) ? '' : '응급처치')}: ${boxes(O.mdTx, d.mdTx)}
        <div><span class="ind"></span>${boxes(['약물투여'], isEmptyArr(d.mdDrug) ? '' : '약물투여')}: ${boxes(O.mdDrug, d.mdDrug)}</div>
        <div><span class="ind"></span>${boxes(O.mdOther, d.mdOther)}</div>
        ${d.mdContent ? `<div><b class="lb">상세</b>${v(d.mdContent)}</div>` : ''}</td></tr>

    <tr><th class="sec">평가<br>소견</th><td class="pre">${v(d.impression)}</td></tr>

    <tr><th rowspan="2" class="sec">이송</th>
      <td>${boxes(['이송', '미이송'], d.transported)} <span class="sp"></span><b class="lb">이송 병원</b>${v(d.hospital)}
        <span class="sp"></span><b class="lb">재이송</b>${boxes(['없음', '있음'], d.retransfer)}</td></tr>
    <tr><td><b class="lb">미이송 사유</b>${boxes(O.noTx, d.noTxReason, d.noTxEtc)}
        <div><b class="lb">재이송 사유</b>${boxes(O.reTx, d.reTxReason)}</div></td></tr>
  </table>

  <table class="sh sign">
    <tr><th>1급 응급구조사</th><th>2급 응급구조사</th><th>운전 대원</th><th>인계자 (${boxes(['의사', '간호사'], d.receiverRole)})</th><th>인계자 서명</th></tr>
    <tr><td>${v(d.crew1)}</td><td>${v(d.crew2)}</td><td>${v(d.driver)}</td><td>${v(d.receiverName)}</td>
        <td class="sigcell">${d.signature ? `<img src="${d.signature}" alt="인계자 서명">` : ''}</td></tr>
  </table>
  <p class="sh-foot">※ 「119구조·구급에 관한 법률 시행규칙」 별지 제5호서식(구급활동일지) 항목을 참고한 <b>교육 실습용 양식</b>이며 공문서가 아닙니다. 모든 인적사항은 가상 정보입니다.</p>
</div>`;
  };
})();
