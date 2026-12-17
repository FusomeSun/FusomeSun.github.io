/* main_life.js — Life 页动效：飘升的光点与种子 */
(function () {
  'use strict';

  var CFG = {
    count: 90,
    riseSpeed: [14, 42],
    swayAmp: [18, 55],
    dprCap: 2,
    fadeMs: 420
  };

  var COLORS = [[255, 244, 205], [214, 240, 190], [180, 235, 200]];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  var cache = {};
  function sprite(rgb) {
    var k = rgb.join(',');
    if (cache[k]) return cache[k];
    var R = 16, c = document.createElement('canvas');
    c.width = c.height = R * 2;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(R, R, 0, R, R, R);
    grd.addColorStop(0, 'rgba(' + k + ',1)');
    grd.addColorStop(0.18, 'rgba(' + k + ',0.5)');
    grd.addColorStop(1, 'rgba(' + k + ',0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, R * 2, R * 2);
    cache[k] = c;
    return c;
  }

  var canvas, ctx, W = 0, H = 0, dpr = 1;
  var parts = [], raf = 0, running = false, alpha = 0;
  var last = 0;

  function make(anywhere) {
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + rand(20, 120),
      r: rand(0.8, 2.6),
      sp: rand(CFG.riseSpeed[0], CFG.riseSpeed[1]),
      amp: rand(CFG.swayAmp[0], CFG.swayAmp[1]),
      ph: Math.random() * Math.PI * 2,
      fq: rand(0.3, 0.9),
      tw: rand(0.6, 1.6),
      tp: Math.random() * Math.PI * 2,
      rgb: pick(COLORS)
    };
  }

  function build() {
    parts.length = 0;
    for (var i = 0; i < CFG.count; i++) parts.push(make(true));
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

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    var t = now * 0.001;

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = alpha;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y -= p.sp * dt;
      p.ph += p.fq * dt;

      if (p.y < -60) { parts[i] = make(false); continue; }

      var x = p.x + Math.sin(p.ph) * p.amp;
      var tw = 0.45 + 0.55 * Math.sin(t * p.tw + p.tp);
      var size = p.r * 9;

      ctx.globalAlpha = alpha * tw;
      ctx.drawImage(sprite(p.rgb), x - size / 2, p.y - size / 2, size, size);

      ctx.globalAlpha = alpha * tw * 0.25;
      ctx.drawImage(sprite(p.rgb), x - size * 0.2, p.y, size * 0.4, size * 1.6);
    }
    ctx.globalAlpha = 1;
  }

  function start() {
    if (running) return;
    running = true;
    canvas.style.opacity = '1';
    last = 0;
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
    if (!link) { console.error('main_life: 找不到 ' + selector); return; }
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

  window.LifeAnim = { init: init };
})();
