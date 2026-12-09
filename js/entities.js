window.CS = window.CS || {};

window.CS.Effects = (() => {
  const particles = [];
  const floatTexts = [];
  const lightnings = [];
  const rings = [];
  const stars = [];

  for (let i = 0; i < 75; i++) {
    stars.push({
      x: Math.random() * 2000,
      y: Math.random() * 2000,
      size: Math.random() * 2 + 0.6,
      alpha: Math.random() * 0.5 + 0.15,
      layer: Math.random() > 0.5 ? 1 : 0.4
    });
  }

  function clear() {
    particles.length = 0;
    floatTexts.length = 0;
    lightnings.length = 0;
    rings.length = 0;
  }

  function spawnParticles(x, y, color, count = 10, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.53,
        color,
        size: 2 + Math.random() * 3
      });
    }
  }

  function addFloatText(x, y, text, color = "#f8fafc", size = 14) {
    floatTexts.push({ x, y, text, color, size, life: 0.75 });
  }

  function addRing(x, y, r, maxR, color, alpha = 0.9) {
    rings.push({ x, y, r, maxR, color, alpha });
  }

  function addLightning(pts, life = 0.16) {
    lightnings.push({ pts, life });
  }

  function updateStars(dt, w, h, driftSpeed) {
    for (const s of stars) {
      s.y += driftSpeed * s.layer * dt;
      if (s.y > h + 10) {
        s.y = -10;
        s.x = Math.random() * w;
      }
    }
  }

  function updateAll(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 9 * dt;
      rg.alpha -= 2.4 * dt;
      if (rg.alpha <= 0) rings.splice(i, 1);
    }
    for (let i = lightnings.length - 1; i >= 0; i--) {
      lightnings[i].life -= dt;
      if (lightnings[i].life <= 0) lightnings.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 34 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawBackground(ctx, w, h) {
    for (const s of stars) {
      ctx.fillStyle = `rgba(148, 163, 184, ${s.alpha})`;
      ctx.fillRect(s.x % w, s.y % h, s.size, s.size);
    }
    ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  function drawForeground(ctx) {
    for (const rg of rings) {
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.alpha);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const l of lightnings) {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      l.pts.forEach((pt, idx) => {
        const jx = idx === 0 ? pt.x : pt.x + (Math.random() - 0.5) * 14;
        const jy = idx === 0 ? pt.y : pt.y + (Math.random() - 0.5) * 14;
        if (idx === 0) ctx.moveTo(jx, jy);
        else ctx.lineTo(jx, jy);
      });
      ctx.stroke();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.6);
      ctx.fillStyle = ft.color;
      ctx.font = `800 ${ft.size}px system-ui`;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    clear,
    spawnParticles,
    addFloatText,
    addRing,
    addLightning,
    updateStars,
    updateAll,
    drawBackground,
    drawForeground
  };
})();
