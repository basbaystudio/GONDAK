/* GÖNDAK Üye Paneli — istemci betiği (CSP uyumlu, satır içi betik yok) */
(function () {
  'use strict';
  var base = (document.currentScript && document.currentScript.dataset.base) || '';
  var meta = function (n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content : ''; };

  document.addEventListener('DOMContentLoaded', function () {
    // Mobil menü
    document.querySelectorAll('[data-toggle-nav]').forEach(function (b) {
      b.addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
    });
    document.addEventListener('click', function (e) {
      if (document.body.classList.contains('nav-open') && !e.target.closest('.sidebar,[data-toggle-nav]')) document.body.classList.remove('nav-open');
    });

    // Onay isteyen formlar
    document.querySelectorAll('form[data-confirm]').forEach(function (f) {
      f.addEventListener('submit', function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
    });

    // Kopyala
    document.querySelectorAll('[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        navigator.clipboard.writeText(b.dataset.copy).then(function () { b.textContent = 'Kopyalandı ✓'; });
      });
    });

    // Etkinlik formunu aç
    document.querySelectorAll('[data-open]').forEach(function (a) {
      a.addEventListener('click', function () {
        var el = document.getElementById(a.dataset.open);
        if (el) { el.classList.remove('collapsed'); }
      });
    });

    // Yoklama: sayaç, tümünü işaretle, arama
    var counter = document.querySelector('[data-present-count]');
    var checks = document.querySelectorAll('.att-check');
    var recount = function () {
      if (counter) counter.textContent = Array.prototype.filter.call(checks, function (c) { return c.checked; }).length;
    };
    checks.forEach(function (c) { c.addEventListener('change', recount); });
    var all = document.querySelector('[data-check-all]');
    if (all) all.addEventListener('click', function () {
      var allOn = Array.prototype.every.call(checks, function (c) { return c.checked; });
      checks.forEach(function (c) { c.checked = !allOn; });
      all.textContent = allOn ? 'Tümünü işaretle' : 'İşaretleri kaldır';
      recount();
    });
    document.querySelectorAll('[data-filter]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var q = inp.value.toLocaleLowerCase('tr');
        document.querySelectorAll(inp.dataset.filter).forEach(function (r) {
          r.hidden = q && r.dataset.name.indexOf(q) === -1;
        });
      });
    });

    // Eğitim tarihi seçilince geçerlilik bitişini öner
    var tsel = document.querySelector('select[name="training_id"]');
    if (tsel) {
      var done = tsel.form.querySelector('[name="completed_date"]'), exp = tsel.form.querySelector('[name="expiry_date"]');
      var suggest = function () {
        var m = parseInt(tsel.selectedOptions[0].dataset.validity || '0', 10);
        if (!m || !done.value || exp.dataset.touched) return;
        var d = new Date(done.value); d.setMonth(d.getMonth() + m);
        exp.value = d.toISOString().slice(0, 10);
      };
      exp.addEventListener('input', function () { exp.dataset.touched = '1'; });
      tsel.addEventListener('change', suggest); done.addEventListener('change', suggest);
    }

    setupPush();
  });

  // ---------- PWA ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(base + '/sw.js', { scope: base + '/' }).catch(function () {});
    });
  }

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function urlB64ToUint8(s) {
    var pad = '='.repeat((4 - s.length % 4) % 4);
    var raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function sendSub(sub) {
    var body = sub.toJSON(); body.action = 'subscribe';
    return fetch(meta('push-endpoint'), {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: '_csrf=' + encodeURIComponent(meta('csrf')) + '&payload=' + encodeURIComponent(JSON.stringify(body))
    });
  }

  function subscribe() {
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(meta('vapid')) });
      });
    }).then(sendSub);
  }

  function setupPush() {
    var banner = document.getElementById('push-banner');
    if (!banner || !meta('vapid') || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;

    if (Notification.permission === 'granted') { subscribe().catch(function () {}); return; }
    if (Notification.permission === 'denied') return;

    var dismissed = parseInt(localStorage.getItem('gondak-push-dismiss') || '0', 10);
    if (isStandalone() && Date.now() - dismissed > 3 * 864e5) banner.hidden = false;

    banner.querySelector('[data-push-enable]').addEventListener('click', function () {
      Notification.requestPermission().then(function (p) {
        banner.hidden = true;
        if (p === 'granted') return subscribe();
      }).catch(function () { banner.hidden = true; });
    });
    banner.querySelector('[data-push-dismiss]').addEventListener('click', function () {
      localStorage.setItem('gondak-push-dismiss', String(Date.now()));
      banner.hidden = true;
    });
  }
})();
