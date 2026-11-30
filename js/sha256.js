/* SHA-256 (외부 라이브러리 없이) — 수업 코드 확인용
   https가 아닌 곳(파일로 연 경우)에서도 동작하도록 직접 구현 */
window.EMS = window.EMS || {};

(function () {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const ror = (x, n) => (x >>> n) | (x << (32 - n));

  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length, total = Math.ceil((len + 9) / 64) * 64;
    const m = new Uint8Array(total); m.set(bytes); m[len] = 0x80;
    const dv = new DataView(m.buffer), bits = len * 8;
    dv.setUint32(total - 8, Math.floor(bits / 0x100000000)); dv.setUint32(total - 4, bits >>> 0);
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Uint32Array(64);
    for (let i = 0; i < total; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
      for (let t = 16; t < 64; t++) {
        const s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) >>> 0;
        const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H = H.map((x, k) => (x + [a, b, c, d, e, f, g, h][k]) >>> 0);
    }
    return H.map(x => x.toString(16).padStart(8, '0')).join('');
  }

  /* 수업 코드 → 확인값. 띄어쓰기·영문 대소문자는 구분하지 않음. 여러 번 반복해 무작위 대입을 느리게 함 */
  const ROUNDS = 5000;
  EMS.normalizeCode = code => String(code || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
  EMS.hashCode = (salt, code) => {
    let h = salt + ':' + EMS.normalizeCode(code);
    for (let i = 0; i < ROUNDS; i++) h = sha256(h);
    return h;
  };
  EMS.sha256 = sha256;

  /* 수업일별 자동 코드 (기한 없음)
     비밀 문구 → 열쇠(key, 되돌릴 수 없게 여러 번 섞은 값) → 열쇠 + 날짜 → 6자리 코드 (헷갈리는 O·0·I·1 제외)
     앱(config.js)에는 열쇠만 들어가고 비밀 문구는 들어가지 않음 */
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  EMS.codeKey = secret => {
    let h = 'class-key:' + EMS.normalizeCode(secret);
    for (let i = 0; i < ROUNDS; i++) h = sha256(h);
    return h;
  };
  EMS.codeFromKey = (key, date) => {
    let h = 'class-code:' + key + ':' + date;
    for (let i = 0; i < 200; i++) h = sha256(h);
    let out = '';
    for (let i = 0; i < 6; i++) out += ALPHA[parseInt(h.slice(i * 2, i * 2 + 2), 16) % 32];
    return out;
  };
  EMS.localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (s, n) => { const t = new Date(s + 'T00:00'); t.setDate(t.getDate() + n); return EMS.localDate(t); };
  const wday = s => new Date(s + 'T00:00').getDay();
  /* 그날 쓰는 코드가 시작된 날 = 오늘 이전 가장 가까운 「바뀌는 요일」 (시작일보다 앞으로는 가지 않음) */
  EMS.periodStart = (A, date) => {
    if (date < A.start) return null;
    for (let i = 0; i < 7; i++) {
      const d = addDays(date, -i);
      if (d <= A.start) return A.start;
      if (A.days.includes(wday(d))) return d;
    }
    return A.start;
  };
  /* 그 코드를 마지막으로 쓰는 날 = 다음 「바뀌는 요일」 전날 */
  EMS.periodEnd = (A, from) => {
    for (let i = 1; i <= 7; i++) { const d = addDays(from, i); if (A.days.includes(wday(d))) return addDays(d, -1); }
    return addDays(from, 6);
  };
})();
