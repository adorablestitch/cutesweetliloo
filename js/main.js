/* ============================================================
   HEY — shared script
   Handles: stage locking, page transitions, progress dots,
            scroll reveals.
   Every stage page loads this with <script defer src="js/main.js">
   and declares its number via <body data-stage="N">.
   ============================================================ */

(function () {
  'use strict';

  var TOTAL = 8;
  var KEY = 'hey:unlocked';

  /* --- storage: never let a blocked/full localStorage break the page --- */
  var memory = null;                      // fallback when storage is unavailable

  function readUnlocked() {
    if (memory !== null) return memory;
    try {
      var n = parseInt(window.localStorage.getItem(KEY), 10);
      return (n >= 1 && n <= TOTAL) ? n : 1;
    } catch (e) {
      return 1;
    }
  }

  function writeUnlocked(n) {
    memory = n;
    try { window.localStorage.setItem(KEY, String(n)); } catch (e) { /* ignore */ }
  }

  function pageFor(n) {
    return n <= 1 ? 'index.html' : 'stage-' + n + '.html';
  }

  /* --- public API --- */
  var Gate = {
    total: TOTAL,

    unlocked: readUnlocked,

    /* Raise the high-water mark to n (never lowers it). */
    unlock: function (n) {
      n = Math.max(1, Math.min(TOTAL, n | 0));
      if (n > readUnlocked()) writeUnlocked(n);
    },

    /* Guard at the top of a stage page. Bounces you back if you skipped ahead. */
    require: function (n) {
      if (n > readUnlocked()) {
        window.location.replace(pageFor(readUnlocked()));
        return false;
      }
      return true;
    },

    /* Finish stage n: unlock n+1 and walk there with a fade. */
    advance: function (n) {
      Gate.unlock(n + 1);
      Gate.go(n + 1);
    },

    /* Fade out, then navigate. */
    go: function (target) {
      var href = (typeof target === 'number') ? pageFor(target) : target;
      document.body.classList.add('is-leaving');
      window.setTimeout(function () { window.location.href = href; }, 600);
    },

    /* Wipe progress — handy while you're testing. */
    reset: function () {
      memory = null;
      try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      window.location.href = 'index.html';
    }
  };

  window.Gate = Gate;

  /* --- progress dots --- */
  function paintProgress(current) {
    var bar = document.querySelector('.progress');
    if (!bar) return;
    bar.innerHTML = '';
    for (var i = 1; i <= TOTAL; i++) {
      var dot = document.createElement('i');
      if (i < current) dot.className = 'done';
      else if (i === current) dot.className = 'now';
      bar.appendChild(dot);
    }
    bar.setAttribute('aria-label', 'Stage ' + current + ' of ' + TOTAL);
  }

  /* --- scroll reveals --- */
  function watchReveals() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    if (!('IntersectionObserver' in window)) {
      for (var i = 0; i < items.length; i++) items[i].classList.add('in');
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

    items.forEach(function (el) { io.observe(el); });
  }

  /* --- boot --- */
  var stage = parseInt(document.body.getAttribute('data-stage'), 10) || 1;

  // ?reset=1 clears progress — for your own testing, remove nothing on her end.
  if (/[?&]reset=1/.test(window.location.search)) {
    try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  }

  // Stage 1 is always open; later stages must be earned.
  if (stage > 1 && !Gate.require(stage)) return;

  // Reaching a stage legitimately keeps it unlocked on refresh.
  Gate.unlock(stage);

  document.body.classList.add('is-entering');
  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () {
      document.body.classList.remove('is-entering');
    });
  });

  paintProgress(stage);
  watchReveals();

  /* Any element with data-next fades out and moves on when clicked.
     <button data-next>Continue</button>            -> next stage
     <button data-next="4">Skip</button>            -> stage 4
     <a href="thanks.html" data-next>Done</a>       -> that page          */
  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest && ev.target.closest('[data-next]');
    if (!el) return;
    ev.preventDefault();

    var raw = el.getAttribute('data-next');
    if (!raw) { Gate.advance(stage); return; }

    var n = parseInt(raw, 10);
    if (!isNaN(n)) { Gate.unlock(n); Gate.go(n); }
    else { Gate.go(raw); }
  });
})();
