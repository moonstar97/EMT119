/* =========================================================
   구급활동일지 입력 항목 정의
   기준: 「119구조·구급에 관한 법률 시행규칙」 별지 제5호서식(구급활동일지) 항목
   ※ 교육 실습용 — 학교 실습 범위에 맞게 일부 항목을 단순화했습니다.
   ========================================================= */
window.EMS = window.EMS || {};

EMS.TIMES = [
  { id: 'tCall',     label: '신고 일시' },
  { id: 'tDispatch', label: '출동' },
  { id: 'tArrive',   label: '현장 도착' },
  { id: 'tContact',  label: '환자 접촉' },
  { id: 'tDepart',   label: '현장 출발' },
  { id: 'tHospital', label: '병원 도착' },
  { id: 'tReturn',   label: '귀소' },
];

/* 활력징후: 1차 / 2차 나란히 비교 (abn = 학습 참고용 주의 범위) */
EMS.VITALS = [
  { k: 'time', t: '측정 시각', type: 'time' },
  { k: 'sbp',  t: '혈압 (수축기)', u: 'mmHg',  abn: v => v < 90 || v >= 180 },
  { k: 'dbp',  t: '혈압 (이완기)', u: 'mmHg',  abn: v => v < 50 || v >= 110 },
  { k: 'hr',   t: '맥박',          u: '회/분', abn: v => v < 50 || v > 120 },
  { k: 'rr',   t: '호흡',          u: '회/분', abn: v => v < 10 || v >= 30 },
  { k: 'bt',   t: '체온',          u: '℃',     abn: v => v < 35 || v >= 38.5, step: '0.1' },
  { k: 'spo2', t: 'SpO₂',          u: '%',     abn: v => v < 94 },
  { k: 'bst',  t: '혈당',          u: 'mg/dL', abn: v => v < 70 || v >= 300 },
];

EMS.GCS = {
  gcsE: { t: 'E 눈뜨기', o: [['4','4 자발적'],['3','3 소리에'],['2','2 통증에'],['1','1 없음']] },
  gcsV: { t: 'V 언어',   o: [['5','5 지남력 있음'],['4','4 혼동'],['3','3 부적절한 단어'],['2','2 이해불가 소리'],['1','1 없음']] },
  gcsM: { t: 'M 운동',   o: [['6','6 지시 따름'],['5','5 통증 위치'],['4','4 회피'],['3','3 이상굴곡'],['2','2 이상신전'],['1','1 없음']] },
};

const _has = (d, k, v) => Array.isArray(d[k]) ? d[k].includes(v) : d[k] === v;
EMS.has = _has;

EMS.OPT = {
  place:     ['집', '도로', '학교/교육시설', '공공장소', '기타'],
  pmh:       ['고혈압', '당뇨', '심장질환', '뇌혈관질환', '호흡기질환', '결핵', '간질환', '신장질환', '암', '알레르기', '기타', '없음', '미상'],
  symptom:   ['흉통', '호흡곤란', '의식장애', '복통', '두통', '발열', '심정지', '경련', '실신', '어지러움', '오심/구토', '마비', '출혈', '전신쇠약', '기타'],
  mechanism: ['교통사고', '추락', '넘어짐', '둔상', '관통상', '화상', '중독', '익수', '열/한랭 손상', '동물/곤충', '기계 끼임', '기타'],
  traffic:   ['운전자', '동승자', '보행자', '자전거', '오토바이', '개인형 이동장치'],
  site:      ['머리', '얼굴', '목', '가슴', '배', '등/허리', '골반', '팔', '다리', '전신'],
  injForm:   ['골절', '탈구', '염좌', '열상', '찰과상', '타박상', '절단', '압궤', '화상', '출혈'],
  pupilSize: ['', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  reflex:    ['정상', '느림', '무반응'],
  triage:    ['응급', '준응급', '잠재응급', '대상외'],
  ktas:      ['1', '2', '3', '4', '5'],
  airway:    ['도수조작', 'OPA', 'NPA', 'I-gel/성문외기도기', '기관내삽관', '흡인'],
  o2:        ['비강캐뉼라', '단순마스크', '비재호흡마스크', 'BVM'],
  cpr:       ['가슴압박', 'AED'],
  circ:      ['IV 확보'],
  fluid:     ['', '생리식염수(N/S)', '하트만(H/S)', '5% 포도당(D5W)', '기타'],
  fix:       ['경추보호대', '부목', '척추고정판'],
  wound:     ['지혈', '드레싱'],
  etc:       ['보온', '체위 유지', '심리적 지지'],
  noTx:      ['이송 거절(환자/보호자)', '현장 처치 후 귀가', '사망', '환자 없음', '다른 차량 이송', '기타'],
  reTx:      ['전문의 부재', '병상 부족', '장비 고장', '환자/보호자 변심', '기타'],
};

const isDisease = d => d.category === '질병';
const isTrauma  = d => d.category === '질병외(외상)';

EMS.STEPS = [
 { id: 'dispatch', tab: '출동/시간', title: '출동 · 시간',
   desc: '각 시각 옆의 「현재」 버튼을 누르면 지금 시각(HH:MM)이 들어갑니다.',
   cards: [
    { title: '출동 정보', fields: [
      { id: 'unitName',    label: '출동대명', type: 'text', required: true, placeholder: '○○119안전센터 구급대' },
      { id: 'studentId',   label: '학번', type: 'text', required: true, inputmode: 'numeric', placeholder: '20260001' },
      { id: 'studentName', label: '작성자명', type: 'text', required: true, placeholder: '홍길동' },
      { id: 'reportDate',  label: '신고 일자', type: 'date', required: true },
    ]},
    { title: '활동 시각', fields: [ { id: '_times', type: 'times' } ] },
    { title: '환자 발생 장소', fields: [
      { id: 'place',    label: '발생 장소', type: 'radio', required: true, wide: true, options: EMS.OPT.place },
      { id: 'placeEtc', label: '기타 장소 (직접 입력)', type: 'text', show: d => d.place === '기타' },
      { id: 'placeAddr', label: '상세 위치 (가상 주소)', type: 'text', wide: true, placeholder: '예: 실습시 교육구 구급로 119' },
    ]},
 ]},

 { id: 'patient', tab: '환자정보', title: '환자 정보', notice: true,
   desc: '모든 인적사항은 실습용 가상 정보로 작성합니다.',
   cards: [
    { title: '인적 사항', fields: [
      { id: 'ptName', label: '성명', type: 'text', required: true, placeholder: '환자A 또는 홍○○' },
      { id: 'ptAnon', label: '표기 방식', type: 'check', text: '가명/익명 표기' },
      { id: 'ptSex',  label: '성별', type: 'radio', required: true, big: true, options: ['남', '여'] },
      { id: 'ptAge',  label: '나이', type: 'number', required: true, inputmode: 'numeric' },
      { id: 'ptAgeUnit', label: '나이 단위', type: 'radio', big: true, options: ['세', '개월'] },
      { id: 'ptJob',  label: '직업', type: 'text', placeholder: '회사원, 학생, 무직 등' },
      { id: 'foreigner', label: '외국인 여부', type: 'radio', options: ['내국인', '외국인'] },
      { id: 'nationality', label: '국적', type: 'text', show: d => d.foreigner === '외국인' },
      { id: '_rrn', label: '주민등록번호 (실습용 가상 번호 · 선택)', type: 'rrn', wide: true },
    ]},
    { title: '보호자', fields: [
      { id: 'guardianRel',   label: '보호자 관계', type: 'text', placeholder: '배우자, 자녀 등' },
      { id: 'guardianPhone', label: '보호자 연락처 (가상)', type: 'tel', placeholder: '010-0000-0000' },
    ]},
 ]},

 { id: 'type', tab: '유형/증상', title: '발생 유형 · 증상',
   desc: '질병 / 질병외(외상)를 먼저 고르면 해당 입력 항목이 나타납니다.',
   cards: [
    { title: '발생 유형', fields: [
      { id: 'category', label: '구분', type: 'radio', required: true, big: true, wide: true, options: ['질병', '질병외(외상)'] },
      { id: 'chiefComplaint', label: '주호소', type: 'textarea', rows: 2, required: true, wide: true, placeholder: '예: 30분 전부터 시작된 쥐어짜는 듯한 흉통' },
      { id: 'onsetTime', label: '발병(사고) 시각', type: 'time', now: true },
    ]},
    { title: '질병 — 병력', show: isDisease, fields: [
      { id: 'pmh', label: '과거 병력 (다중선택)', type: 'checks', wide: true, exclusive: ['없음', '미상'], options: EMS.OPT.pmh },
      { id: 'pmhEtc', label: '기타 병력 / 암 종류 / 알레르기 내용', type: 'text', wide: true,
        show: d => ['기타', '암', '알레르기'].some(v => _has(d, 'pmh', v)) },
      { id: 'meds', label: '복용 약물', type: 'text', wide: true, placeholder: '예: 암로디핀, 메트포르민' },
    ]},
    { title: '질병 — 주증상', show: isDisease, fields: [
      { id: 'symptoms', label: '주증상 (다중선택)', type: 'checks', wide: true, options: EMS.OPT.symptom },
      { id: 'symptomEtc', label: '기타 증상', type: 'text', wide: true, show: d => _has(d, 'symptoms', '기타') },
    ]},
    { title: '질병외(외상) — 손상기전', show: isTrauma, fields: [
      { id: 'mechanism', label: '손상기전 (다중선택)', type: 'checks', wide: true, options: EMS.OPT.mechanism },
      { id: 'trafficRole', label: '교통사고 손상자', type: 'radio', wide: true, options: EMS.OPT.traffic, show: d => _has(d, 'mechanism', '교통사고') },
      { id: 'mechanismNote', label: '사고 상황', type: 'text', wide: true, placeholder: '예: 계단 3칸 높이에서 넘어짐, 헬멧 미착용' },
    ]},
    { title: '질병외(외상) — 손상 부위 및 형태', show: isTrauma, fields: [
      { id: 'injSite', label: '손상 부위 (다중선택)', type: 'checks', wide: true, options: EMS.OPT.site },
      { id: 'injForm', label: '손상 형태 (다중선택)', type: 'checks', wide: true, options: EMS.OPT.injForm },
      { id: 'injNote', label: '손상 상세', type: 'text', wide: true, placeholder: '예: 우측 전완부 열상 3 cm, 변형 동반' },
    ]},
 ]},

 { id: 'assess', tab: '환자평가', title: '환자 평가 (바이탈)',
   desc: 'GCS 세 항목을 모두 고르면 총점이 자동 계산됩니다. 활력징후의 빨간 칸은 주의 범위입니다.',
   cards: [
    { title: '의식 상태', fields: [
      { id: 'avpu', label: 'AVPU', type: 'radio', required: true, big: true, wide: true, options: ['A', 'V', 'P', 'U'], hint: 'A 명료 · V 언어반응 · P 통증반응 · U 무반응' },
      { id: '_gcs', label: 'GCS', type: 'gcs', wide: true },
    ]},
    { title: '동공 반응', fields: [
      { id: 'pupilLSize', label: '좌 크기', type: 'select', unit: 'mm', options: EMS.OPT.pupilSize },
      { id: 'pupilLRef',  label: '좌 빛반사', type: 'radio', options: EMS.OPT.reflex },
      { id: 'pupilRSize', label: '우 크기', type: 'select', unit: 'mm', options: EMS.OPT.pupilSize },
      { id: 'pupilRRef',  label: '우 빛반사', type: 'radio', options: EMS.OPT.reflex },
    ]},
    { title: '활력징후 (1차 / 2차 비교)', fields: [ { id: '_vitals', type: 'vitals' } ] },
    { title: '환자 중증도 분류', fields: [
      { id: 'ktas',   label: 'Pre-KTAS', type: 'radio', big: true, options: EMS.OPT.ktas, hint: '1 소생 · 2 긴급 · 3 응급 · 4 준응급 · 5 비응급' },
      { id: 'triage', label: '병원 전 중증도', type: 'radio', wide: true, options: EMS.OPT.triage },
    ]},
 ]},

 { id: 'treat', tab: '응급처치', title: '응급처치 · 의료지도',
   desc: '시행한 처치를 모두 선택합니다.',
   cards: [
    { title: '기도 · 호흡', fields: [
      { id: 'txAirway', label: '기도 확보', type: 'checks', wide: true, options: EMS.OPT.airway },
      { id: 'txO2',     label: '산소 투여', type: 'checks', wide: true, options: EMS.OPT.o2 },
      { id: 'txO2Flow', label: '산소 유량', type: 'number', unit: 'L/min', step: '0.5', show: d => (d.txO2 || []).length > 0 },
    ]},
    { title: '심폐소생술 · 순환', fields: [
      { id: 'txCpr', label: '심폐소생술', type: 'checks', wide: true, options: EMS.OPT.cpr },
      { id: 'txAedShocks', label: 'AED 제세동 횟수', type: 'number', unit: '회', inputmode: 'numeric', show: d => _has(d, 'txCpr', 'AED') },
      { id: 'txCirc', label: '순환', type: 'checks', options: EMS.OPT.circ },
      { id: 'txFluid', label: '수액 종류', type: 'select', options: EMS.OPT.fluid, show: d => _has(d, 'txCirc', 'IV 확보') },
      { id: 'txFluidEtc', label: '수액 상세 (기타/용량)', type: 'text', show: d => _has(d, 'txCirc', 'IV 확보') },
    ]},
    { title: '고정 · 상처 · 기타', fields: [
      { id: 'txFix',   label: '고정', type: 'checks', options: EMS.OPT.fix },
      { id: 'txWound', label: '상처 처치', type: 'checks', options: EMS.OPT.wound },
      { id: 'txEtc',   label: '기타', type: 'checks', options: EMS.OPT.etc },
      { id: 'txNote',  label: '처치 세부 내용', type: 'textarea', wide: true, placeholder: '처치 시각, 처치 후 반응·상태 변화 등' },
    ]},
    { title: '의료지도', fields: [
      { id: 'md', label: '의료지도 요청', type: 'radio', big: true, wide: true, options: ['요청', '미요청'] },
      { id: 'mdDoctor',   label: '지도 의사명', type: 'text', show: d => d.md === '요청' },
      { id: 'mdHospital', label: '지도 병원명', type: 'text', show: d => d.md === '요청' },
      { id: 'mdContent',  label: '지도 내용', type: 'textarea', rows: 3, wide: true, show: d => d.md === '요청' },
    ]},
 ]},

 { id: 'transport', tab: '소견/이송', title: '평가 소견 · 이송',
   desc: '템플릿 버튼은 커서 위치에 항목을 넣어 줍니다. 입력해 둔 병력·약물은 SAMPLE에 자동으로 들어갑니다.',
   cards: [
    { title: '구급대원 평가 소견', fields: [
      { id: 'impression', label: '평가 소견 서술', type: 'textarea', rows: 9, required: true, wide: true, templates: true,
        placeholder: '환자 상태, 평가 내용, 처치와 반응을 서술합니다.' },
    ]},
    { title: '이송', fields: [
      { id: 'transported', label: '이송 여부', type: 'radio', required: true, big: true, wide: true, options: ['이송', '미이송'] },
      { id: 'hospital', label: '이송 병원명', type: 'text', show: d => d.transported === '이송', placeholder: '가상대학교병원' },
      { id: 'noTxReason', label: '미이송 사유', type: 'radio', wide: true, options: EMS.OPT.noTx, show: d => d.transported === '미이송' },
      { id: 'noTxEtc', label: '미이송 사유 상세', type: 'text', show: d => d.transported === '미이송' },
      { id: 'retransfer', label: '재이송', type: 'radio', options: ['없음', '있음'], show: d => d.transported === '이송' },
      { id: 'reTxReason', label: '재이송 사유', type: 'radio', wide: true, options: EMS.OPT.reTx, show: d => d.transported === '이송' && d.retransfer === '있음' },
    ]},
    { title: '출동 대원', fields: [
      { id: 'crew1', label: '1급 응급구조사', type: 'text', placeholder: '김○○' },
      { id: 'crew2', label: '2급 응급구조사', type: 'text', placeholder: '이○○' },
      { id: 'driver', label: '운전 대원', type: 'text', placeholder: '박○○' },
    ]},
    { title: '환자 인계', fields: [
      { id: 'receiverRole', label: '인계자', type: 'radio', big: true, options: ['의사', '간호사'] },
      { id: 'receiverName', label: '인계자 성명', type: 'text', placeholder: '○○○' },
      { id: '_sign', label: '인계자 서명', type: 'signature', wide: true },
    ]},
 ]},
];

EMS.TEMPLATES = {
  SAMPLE: d => [
    '[SAMPLE]',
    `S (증상/징후): ${d.chiefComplaint || ''}`,
    `A (알레르기): ${EMS.has(d, 'pmh', '알레르기') ? (d.pmhEtc || '있음') : ''}`,
    `M (복용약물): ${d.meds || ''}`,
    `P (과거력): ${(d.pmh || []).join(', ')}`,
    'L (마지막 식사): ',
    'E (발생 전 상황): ',
  ].join('\n'),
  OPQRST: () => [
    '[OPQRST]',
    'O (발생 Onset): ',
    'P (유발/완화 Provocation): ',
    'Q (양상 Quality): ',
    'R (부위/방사 Region/Radiation): ',
    'S (강도 Severity 0~10): ',
    'T (시간/경과 Time): ',
  ].join('\n'),
};

/* 평탄화된 필드 목록 */
EMS.FIELDS = EMS.STEPS.flatMap(s => s.cards.flatMap(c => c.fields.map(f => ({ ...f, step: s.id, cardShow: c.show }))));
