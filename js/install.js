/* 앱 설치(PWA) — 홈 화면·바탕화면에 아이콘으로 설치하고 오프라인에서도 실행 */
(function () {
  const $ = s => document.querySelector(s);
  const btn = $('#btnInstall'), dlg = $('#installDlg');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;

  // 서비스 워커 등록 (http/https에서만 가능 — 파일을 더블클릭해 연 경우는 건너뜀)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  if (standalone) { btn.hidden = true; return; }   // 이미 앱으로 실행 중
  btn.hidden = false;

  // Android·Windows의 Chrome/Edge: 브라우저 설치 창을 바로 띄움
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', () => { btn.hidden = true; deferred = null; dlg.open && dlg.close(); });

  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      if (outcome === 'accepted') btn.hidden = true;
      return;
    }
    // 설치 창을 바로 띄울 수 없는 경우(iPhone·iPad, 파일로 연 경우 등) 안내 표시
    $('#instFile').hidden = location.protocol.startsWith('http');
    $('#instIOS').open = isIOS;
    $('#instAndroid').open = !isIOS && /Android/.test(ua);
    $('#instPC').open = !isIOS && !/Android/.test(ua);
    dlg.showModal();
  });
  $('#btnCloseInstall').addEventListener('click', () => dlg.close());
})();
