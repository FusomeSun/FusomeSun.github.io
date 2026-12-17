/* mind-stars.js — 星空动效（鼠标悬停 Mind 触发，独立 canvas） */
(function () {
  'use strict';

  var CFG = {
    starArea: 12000,        // 每多少平方像素一颗星，越大越稀
    maxStars: 160,
    linkDist: 115,          // 星间连线最大距离
    maxMeteors: 3,
    meteorGap: [900, 2600], // 流星生成间隔（毫秒）
    fadeMs: 420,            // 淡入淡出时长
    parallax: 16,           // 鼠标视差幅度
    dprCap: 2               // 高分屏倍率上限
  };

  var COLORS = [
    [255, 255, 255],
    [205, 225, 255],
    [255, 235, 205]
  ];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  /* ---------- 预渲染星点精灵：避免每帧做径向渐变/阴影 ---------- */
  var spriteCache = {};
  function getSprite(rgb) {
    var key = rgb[0] + ',' + rgb[1] + ',' + rgb[2];
    if (spriteCache[key]) return spriteCache[key];
    var R = 14, c = document.createElement('canvas');
    c.width = c.height = R * 2;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(R, R, 0, R, R, R);
    grd.addColorStop(0.0, 'rgba(' + key + ',1)');
    grd.addColorStop(0.2, 'rgba(' + key + ',0.5)');
    grd.addColorStop(1.0, 'rgba(' + key + ',0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, R * 2, R * 2);
    spriteCache[key] = c;
    return c;
  }

  /* ---------- 状态 ---------- */
  var canvas = null, ctx = null;
  var W = 0, H = 0, dpr = 1;
  var stars = [], meteors = [];
  var raf = 0, running = false, alpha = 0;
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var last = 0, sinceMeteor = 0;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function build() {
    var target = Math.min(CFG.maxStars, Math.round((W * H) / CFG.starArea));
    stars.length = 0;
    for (var i = 0; i < target; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        z: rand(0.25, 1),                       // 景深：影响速度、大小、亮度
        r: rand(0.7, 2.1),
        vx: rand(-6, 6),
        vy: rand(-4, 4),
        ph: Math.random() * Math.PI * 2,        // 闪烁相位
        sp: rand(0.5, 1.5),
        rgb: pick(COLORS)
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

  function spawnMeteor() {
    if (meteors.length >= CFG.maxMeteors) return;
    var fromTop = Math.random() < 0.6;
    meteors.push({
      x: fromTop ? rand(0, W * 0.9) : W + 40,
      y: fromTop ? rand(-60, H * 0.35) : rand(0, H * 0.5),
      sp: rand(520, 820),
      ang: rand(Math.PI * 0.62, Math.PI * 0.78),
      len: rand(90, 190),
      life: 0,
      max: rand(0.9, 1.5)
    });
  }

  /* ---------- 主循环 ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    var dt = Math.min((now - last) / 1000, 0.05);   // 防止切标签页后跳帧
    last = now;

    // 视差缓动
    mx += (tmx - mx) * 0.06;
    my += (tmy - my) * 0.06;

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = alpha;

    var t = now * 0.001;
    var i, s, ox, oy;

    /* --- 星星 --- */
    for (i = 0; i < stars.length; i++) {
      s = stars[i];
      s.x += s.vx * s.z * dt;
      s.y += s.vy * s.z * dt;
      if (s.x < -20) s.x = W + 20; else if (s.x > W + 20) s.x = -20;
      if (s.y < -20) s.y = H + 20; else if (s.y > H + 20) s.y = -20;

      var tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
      ox = mx * s.z;
      oy = my * s.z;
      var sp = getSprite(s.rgb);
      var size = s.r * 8 * (0.6 + s.z * 0.6);
      ctx.globalAlpha = alpha * tw * (0.35 + s.z * 0.65);
      ctx.drawImage(sp, s.x + ox - size / 2, s.y + oy - size / 2, size, size);
    }

    /* --- 星间连线：按透明度分 3 组，每组只 stroke 一次 --- */
    var d2max = CFG.linkDist * CFG.linkDist;
    var buckets = [null, null, null];
    for (i = 0; i < stars.length; i++) {
      var a = stars[i];
      for (var j = i + 1; j < stars.length; j++) {
        var b = stars[j];
        var dx = a.x - b.x, dy = a.y - b.y;
        var d2 = dx * dx + dy * dy;
        if (d2 > d2max) continue;
        var k = ((1 - d2 / d2max) * 3) | 0;
        if (k > 2) k = 2;
        (buckets[k] || (buckets[k] = [])).push(
          a.x + mx * a.z, a.y + my * a.z,
          b.x + mx * b.z, b.y + my * b.z
        );
      }
    }
    ctx.lineWidth = 0.6;
    for (i = 0; i < 3; i++) {
      var seg = buckets[i];
      if (!seg || !seg.length) continue;
      ctx.globalAlpha = alpha * (0.04 + i * 0.045);
      ctx.strokeStyle = '#bcd4ff';
      ctx.beginPath();
      for (var p = 0; p < seg.length; p += 4) {
        ctx.moveTo(seg[p], seg[p + 1]);
        ctx.lineTo(seg[p + 2], seg[p + 3]);
      }
      ctx.stroke();
    }

    /* --- 流星 --- */
    sinceMeteor += dt * 1000;
    if (sinceMeteor > rand(CFG.meteorGap[0], CFG.meteorGap[1])) {
      sinceMeteor = 0;
      spawnMeteor();
    }
    for (i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      m.life += dt;
      m.x += Math.cos(m.ang) * m.sp * dt;
      m.y += -Math.sin(m.ang) * m.sp * dt;
      if (m.life > m.max || m.x < -200 || m.y < -200) {
        meteors.splice(i, 1);
        continue;
      }
      var fade = 1 - m.life / m.max;
      var tx = m.x - Math.cos(m.ang) * m.len;
      var ty = m.y + Math.sin(m.ang) * m.len;
      var grd = ctx.createLinearGradient(m.x, m.y, tx, ty);
      grd.addColorStop(0, 'rgba(255,255,255,' + (0.85 * fade).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = grd;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  /* ---------- 启停 ---------- */
  function start() {
    if (running) return;
    running = true;
    canvas.style.opacity = '1';
    last = 0;
    sinceMeteor = CFG.meteorGap[1] * 0.6;
    var t = setInterval(function () {
      alpha = Math.min(1, alpha + 16 / CFG.fadeMs);
      if (alpha >= 1) clearInterval(t);
    }, 16);
    if (reduced.matches) {           // 用户偏好减少动效：只画静态星空
      running = false;
      drawStatic();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    canvas.style.opacity = '0';
    var t = setInterval(function () {
      alpha = Math.max(0, alpha - 16 / CFG.fadeMs);
      if (alpha > 0) return;
      clearInterval(t);
      cancelAnimationFrame(raf);     // 真正停掉循环，不再空转占 CPU
      meteors.length = 0;
      ctx.clearRect(0, 0, W, H);
    }, 16);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var sp = getSprite(s.rgb);
      var size = s.r * 8 * (0.6 + s.z * 0.6);
      ctx.globalAlpha = 0.4 + s.z * 0.6;
      ctx.drawImage(sp, s.x - size / 2, s.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- 初始化 ---------- */
  function init(selector) {
    if (canvas) return;

    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:0;opacity:0;' +
      'transition:opacity ' + CFG.fade +
          'ms ease';
    document.body.insertBefore(canvas, document.body.firstChild);

    ctx = canvas.getContext('2d');
    resize();

    var link = document.querySelector(selector);
    if (!link) {
      console.error('mind-stars: 找不到 ' + selector);
      return;
    }

    link.addEventListener('mouseenter', start);
    link.addEventListener('mouseleave', stop);

    // 触屏设备：点按切换
    var pinned = false;
    link.addEventListener('touchstart', function (e) {
      e.preventDefault();
      pinned ? (pinned = false, stop()) : (pinned = true, start());
    }, { passive: false });

    // 鼠标视差
    window.addEventListener('mousemove', function (e) {
      tmx = (e.clientX / W - 0.5) * CFG.parallax;
      tmy = (e.clientY / H - 0.5) * CFG.parallax;
    }, { passive: true });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(resize, 150);
    });

    // 标签页切走时暂停，回来再续
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(raf); }
      else if (running) { last = 0; raf = requestAnimationFrame(frame); }
    });
  }

  window.MindStars = { init: init };
})();
