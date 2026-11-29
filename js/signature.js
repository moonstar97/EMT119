/* 터치 서명 캔버스 — 손가락·펜·마우스 지원 */
window.EMS = window.EMS || {};

EMS.Signature = function (canvas, onChange) {
  const ctx = canvas.getContext('2d');
  let drawing = false, last = null, data = '', empty = true;

  function ink() { return getComputedStyle(canvas).color || '#000'; }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;                       // 숨겨진 단계에서는 건너뜀
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    redraw();
  }
  function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!data) return;
    const img = new Image();
    img.onload = () => { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height); };
    img.src = data;
  }
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
  }
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drawing = true; last = pos(e);
    ctx.fillStyle = ink();
    ctx.beginPath(); ctx.arc(last.x, last.y, (window.devicePixelRatio || 1) * 1.4, 0, Math.PI * 2); ctx.fill();
  });
  canvas.addEventListener('pointermove', e => {
    if (!drawing) return;
    const p = pos(e), dpr = window.devicePixelRatio || 1;
    const pressure = e.pressure && e.pointerType === 'pen' ? e.pressure : 0.5;
    ctx.strokeStyle = ink(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = dpr * (1.8 + pressure * 2.4);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p; empty = false;
  });
  const end = () => {
    if (!drawing) return;
    drawing = false; empty = false;
    data = exportBlack();
    onChange && onChange(data);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);

  /* 다크 모드에서 흰 잉크로 그려도 저장·인쇄는 검은색 */
  function exportBlack() {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d');
    x.drawImage(canvas, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  window.addEventListener('resize', resize);
  return {
    resize,
    clear() { data = ''; empty = true; ctx.clearRect(0, 0, canvas.width, canvas.height); onChange && onChange(''); },
    load(d) { data = d || ''; empty = !data; resize(); redraw(); },
    get value() { return data; },
    get isEmpty() { return empty; },
  };
};
