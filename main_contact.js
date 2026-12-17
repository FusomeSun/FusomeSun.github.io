/* main_contact.js — Contact 页动效：涟漪与信号节点 */
(function () {
  'use strict';

  var CFG = {
    nodes: 26,
    linkDist: 190,
    ringGap: [700, 1800],
    ringSpeed: 150,
    ringMax: 320,
    drift: 12,
    dprCap: 2,
    fadeMs: 420
  };

  function rand(a, b) { return a + Math.random() * (b - a); }

  var canvas, ctx, W = 0, H = 0, dpr = 1;
  var nodes = [], rings = [];
  var raf = 0, running = false, alpha = 0;
  var last = 0, since = 0;

  function build() {
    nodes.length = 0;
    for (var i = 0; i < CFG.nodes; i++) {
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: rand(-CFG.drift, CFG.drift),
        vy: rand(-CFG.drift, CFG.drift),
        r: rand(1, 2.2),
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, CFG.dprCap);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function spawnRing() {
    var n = nodes[(Math.random() * nodes.length) | 0];
    rings.push({ x: n.x, y: n.y, r: 0, life: 0 });
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    var t = now * 0.001;

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = alpha;

    var i, j, n;

    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    }

    /* 连线：被涟漪扫到的会变亮 */
    var dm = CFG.linkDist * CFG.linkDist;
    ctx.lineWidth = 0.6;
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        var dx = nodes[i].x - nodes[j].x;
        var dy = nodes[i].y - nodes[j].y;
        var d2 = dx * dx + dy * dy;
        if (d2 > dm) continue;
        var mx = (nodes[i].x + nodes[j].x) / 2;
        var my = (nodes[i].y + nodes[j].y) / 2;
        var hot = 0;
        for (var k = 0; k < rings.length; k++) {
          var rg = rings[k];
          var rd = Math.sqrt((mx - rg.x) * (mx - rg.x) + (my - rg.y) * (my - rg.y));
          if (Math.abs(rd - rg.r) < 45) hot = 1;
        }
        var base = 1 - d2 / dm;
        ctx.strokeStyle = hot ? '#8fd8ff' : '#4a6a9a';
        ctx.globalAlpha = alpha * base * (hot ? 0.45 : 0.12);
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[j].x, nodes[j].y);
        ctx.stroke();
      }
    }

    /* 节点 */
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      var pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + n.ph);
      ctx.globalAlpha = alpha * (0.35 + pulse * 0.5);
      ctx.fillStyle = '#bfe4ff';
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * (1 + pulse * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    /* 涟漪 */
    since += dt * 1000;
    var gap = rand(CFG.ringGap[0], CFG.ringGap[1]);
    if (since > gap) { since = 0; spawnRing(); }

    for (i = rings.length - 1; i >= 0; i--) {
      var r = rings[i];
      r.r += CFG.ringSpeed * dt;
      r.life += dt;
      if (r.r > CFG.ringMax) { rings.splice(i, 1); continue; }
      var fade = 1 - r.r / CFG.ringMax;
      ctx.globalAlpha = alpha * fade * 0.5;
      ctx.strokeStyle = '#7fc9ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * fade * 0.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  function start() {
    if (running) return;
    running = true;
    canvas.style.opacity = '1';
    last = 0;
    since = CFG.ringGap[1] * 0.5;
    var t = setInterval(function () {
      alpha = Math.min(1, alpha + 16 / CFG.fadeMs);
      if (alpha >= 1) clearInterval(t);
    }, 16);
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    canvas.style.opacity = '0';
    var t = setInterval(function () {
      alpha = Math.max(0, alpha - 16 / CFG.fadeMs);
      if (alpha > 0) return;
      clearInterval(t);
      cancelAnimationFrame(raf);
      rings.length = 0;
      ctx.clearRect(0, 0, W, H);
    }, 16);
  }

  function init(selector) {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:0;opacity:0;transition:opacity ' + CFG.fadeMs + 'ms ease';
    document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext('2d');
    resize();

    var link = document.querySelector(selector);
    if (!link) { console.error('main_contact: 找不到 ' + selector); return; }
    link.addEventListener('mouseenter', start);
    link.addEventListener('mouseleave', stop);

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(resize, 150);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (running) { last = 0; raf = requestAnimationFrame(frame); }
    });
  }

  window.ContactAnim = { init: init };
})();
