/* A4 일지를 PDF 파일로 바로 만들기 (브라우저 인쇄 창을 거치지 않음)
   휴대폰 브라우저의 「자동 다크 모드」가 인쇄물을 어둡게 칠하는 문제를 피하려고,
   일지를 그림(캔버스)으로 그린 뒤 그 그림 한 장을 담은 A4 PDF를 직접 만듭니다. 외부 라이브러리 없음. */
(function () {
  window.EMS = window.EMS || {};
  const PX_W = 794, PX_H = 1123;          // A4 (210×297mm) @ 96dpi
  const SCALE = 2.5;                      // 약 240dpi

  /* sheet.css의 화면용 규칙만 모음 (인쇄용 @media print 제외) */
  function sheetCss() {
    const ss = [...document.styleSheets].find(s => (s.href || '').includes('sheet.css'));
    if (!ss) throw new Error('sheet.css 없음');
    return [...ss.cssRules].filter(r => !r.media).map(r => r.cssText).join('\n') +
      '\n.sheet{box-shadow:none!important;margin:0!important;zoom:1!important;width:210mm;min-height:297mm;}' +
      '\n.sheet,.sheet *{-webkit-print-color-adjust:exact;print-color-adjust:exact;}';
  }

  /* 일지 높이 재기 (한 장보다 길면 줄여서 맞춤) */
  function measure(html) {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-10000px;top:0;width:210mm;visibility:hidden;';
    box.innerHTML = html;
    document.body.appendChild(box);
    const s = box.querySelector('.sheet');
    s.style.boxShadow = 'none'; s.style.zoom = '1';
    const r0 = s.getBoundingClientRect();
    // 서명 같은 그림은 SVG 안에서 안 그려지는 브라우저가 있어 위치를 재 두고 나중에 직접 그림
    const imgs = [...s.querySelectorAll('img')].map(i => { const r = i.getBoundingClientRect(); return { src: i.src, x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }; });
    box.remove();
    return { h: Math.max(PX_H, Math.ceil(r0.height)), imgs };
  }

  function loadImg(src) {
    return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림 변환 실패')); i.src = src; });
  }

  async function sheetToJpeg(html) {
    const { h, imgs } = measure(html);
    const doc = document.implementation.createHTMLDocument('');
    const wrap = doc.createElement('div');
    wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    wrap.style.cssText = `width:${PX_W}px;background:#fff;`;
    wrap.innerHTML = `<style>${sheetCss()}.sheet img{visibility:hidden}</style>${html}`;
    const xhtml = new XMLSerializer().serializeToString(wrap);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PX_W}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
    const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));

    const c = document.createElement('canvas');
    c.width = Math.round(PX_W * SCALE); c.height = Math.round(PX_H * SCALE);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    const k = PX_H / h;                               // 길면 비율 유지하며 줄이고 가운데 정렬
    const dw = c.width * k, dx = (c.width - dw) / 2;
    ctx.drawImage(img, dx, 0, dw, c.height);
    const f = SCALE * k;
    for (const m of imgs) {
      try { ctx.drawImage(await loadImg(m.src), dx + m.x * f, m.y * f, m.w * f, m.h * f); } catch { /* 그림 하나 실패해도 계속 */ }
    }
    const blob = await new Promise((ok, no) => {
      try { c.toBlob(b => b ? ok(b) : no(new Error('그림 저장 실패')), 'image/jpeg', 0.92); } catch (e) { no(e); }
    });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
  }

  /* JPEG 한 장을 A4 한 페이지에 꽉 채운 PDF */
  function jpegToPdf({ bytes, w, h }) {
    const enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
    const PW = 595.28, PH = 841.89;
    const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => put('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => { put(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); put(bytes); put('\nendstream'); });
    obj(5, () => put(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const xref = len;
    put(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  EMS.sheetToPdf = async html => jpegToPdf(await sheetToJpeg(html));
})();
