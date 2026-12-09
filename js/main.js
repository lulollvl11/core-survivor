window.CS = window.CS || {};

window.CS.Game = (() => {
  const { SHIPS, ENEMIES } = window.CS.Config;
  const Audio = window.CS.Audio;
  const Storage = window.CS.Storage;
  const Effects = window.CS.Effects;
  const UI = window.CS.UI;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  let w = 0, h = 0;
  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  let state = "menu"; // menu | play | levelup | pause | gameover
  let player = null;
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let gems = [];

  let joyPointerId = null;
  let joyStart = null;
  let joyCurr = null;
  const keys = {};

  let fireTimer = 0;
  let teslaTimer = 0;
  let spawnTimer = 0;
  let survivalTime = 0;
  let kills = 0;
  let runCredits = 0;
  let nextBossTime = 60;
  let shakeTime = 0;
  let shakeMag = 0;
  let gemCombo = 0;
  let gemComboTimer = 0;
  let lastTime = performance.now();

  function addShake(mag, time) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, time);
  }

  function startRun() {
    Audio.unlock();
    const save = Storage.data;
    const ship = SHIPS.find(s => s.id === save.selectedShip) || SHIPS[0];
    const u = save.upgrades;
    const maxHp = ship.hp + (u.hp || 0) * 20;

    player = {
      x: w / 2,
      y: h / 2,
      r: 15,
      color: ship.color,
      hp: maxHp,
      maxHp,
      regen: 0,
      speed: ship.speed * (1 + (u.spd || 0) * 0.06),
      fireRate: ship.fireRate,
      damage: 10 * (1 + (u.dmg || 0) * 0.15),
      multiShot: ship.multiShot,
      pierce: ship.pierce,
      crit: ship.crit,
      magnet: 90 + (u.mag || 0) * 25,
      creditMult: 1 + (u.greed || 0) * 0.2,
      xp: 0,
      nextXp: 6,
      level: 1,
      orbitBlades: 0,
      orbitAngle: 0,
      teslaLevel: 0,
      dashCd: 0,
      dashMaxCd: 3.5,
      dashActive: 0,
      invuln: 0,
      levels: {}
    };

    bullets = [];
    enemyBullets = [];
    enemies = [];
    gems = [];
    Effects.clear();

    joyPointerId = null;
    joyStart = null;
    joyCurr = null;

    fireTimer = 0;
    teslaTimer = 1.0;
    spawnTimer = 0.2;
    survivalTime = 0;
    kills = 0;
    runCredits = 0;
    nextBossTime = 60;
    gemCombo = 0;
    gemComboTimer = 0;

    state = "play";
    UI.setOverlay(null, true);
  }

  function triggerDash() {
    if (state !== "play" || !player || player.dashCd > 0) return;
    player.dashCd = player.dashMaxCd;
    player.dashActive = 0.22;
    player.invuln = 0.45;
    Audio.dash();
    addShake(6, 0.18);
    Effects.addRing(player.x, player.y, 16, 155, "#38bdf8", 0.9);

    for (const en of enemies) {
      const dx = en.x - player.x;
      const dy = en.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 165 && d > 0.01) {
        en.x += (dx / d) * 65;
        en.y += (dy / d) * 65;
        damageEnemy(en, player.damage * 0.8, false);
      }
    }
  }

  function openLevelUp() {
    state = "levelup";
    joyPointerId = null;
    joyStart = null;
    Audio.levelup();
    UI.setOverlay("levelupOverlay", false);
    UI.renderLevelUp(player, () => {
      state = "play";
      UI.setOverlay(null, true);
    });
  }

  function endRun() {
    state = "gameover";
    Audio.kill(true);
    addShake(12, 0.4);

    const timeBonus = Math.floor(survivalTime * 0.6);
    const totalEarned = Math.round((runCredits + timeBonus) * player.creditMult);
    Storage.recordRunResult(survivalTime, totalEarned);

    UI.showGameOver({
      survivalTime,
      kills,
      level: player.level,
      totalEarned
    });
  }

  function spawnEnemy(forceBoss = false) {
    const pad = 28;
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (edge === 0) { x = Math.random() * w; y = -pad; }
    else if (edge === 1) { x = w + pad; y = Math.random() * h; }
    else if (edge === 2) { x = Math.random() * w; y = h + pad; }
    else { x = -pad; y = Math.random() * h; }

    const scale = 1 + survivalTime * 0.018;

    let type = "drone";
    if (forceBoss) {
      type = "boss";
    } else {
      const roll = Math.random();
      if (survivalTime > 38 && roll < 0.16) type = "shooter";
      else if (survivalTime > 22 && roll < 0.34) type = "tank";
      else if (survivalTime > 12 && roll < 0.62) type = "rusher";
    }

    const cfg = ENEMIES[type];
    const bonusSpeed = (type === "drone" || type === "rusher") ? Math.min(55, survivalTime * 0.48) : 0;

    enemies.push({
      type,
      x, y,
      r: cfg.r,
      hp: cfg.baseHp * scale,
      maxHp: cfg.baseHp * scale,
      speed: cfg.baseSpeed + bonusSpeed,
      color: cfg.color,
      hitFlash: 0,
      shootCd: (type === "boss" || type === "shooter") ? 2.0 : undefined,
      xpVal: cfg.xpVal,
      crVal: cfg.crVal
    });

    if (forceBoss) {
      Effects.addFloatText(w / 2, h * 0.28, "WARNUNG: DREADNOUGHT BOSS!", "#f43f5e", 20);
      addShake(8, 0.35);
    }
  }

  function damageEnemy(en, dmg, isCrit = false) {
    if (en.hp <= 0) return;
    en.hp -= dmg;
    en.hitFlash = 0.08;
    Effects.addFloatText(
      en.x + (Math.random() - 0.5) * 14,
      en.y - en.r,
      isCrit ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`,
      isCrit ? "#facc15" : "#f8fafc",
      isCrit ? 17 : 13
    );

    if (en.hp <= 0) {
      const idx = enemies.indexOf(en);
      if (idx !== -1) enemies.splice(idx, 1);
      kills++;
      runCredits += en.crVal;

      const isBoss = en.type === "boss";
      Audio.kill(isBoss);
      Effects.spawnParticles(en.x, en.y, en.color, isBoss ? 36 : 11, isBoss ? 280 : 170);

      if (isBoss) {
        addShake(11, 0.35);
        Effects.addRing(en.x, en.y, 20, 220, "#facc15", 1);
        for (const g of gems) g.magnetized = true;
      }

      const dropCount = isBoss ? 8 : 1;
      for (let k = 0; k < dropCount; k++) {
        gems.push({
          x: en.x + (Math.random() - 0.5) * (isBoss ? 50 : 6),
          y: en.y + (Math.random() - 0.5) * (isBoss ? 50 : 6),
          val: isBoss ? 3 : en.xpVal,
          magnetized: isBoss
        });
      }
    } else {
      Audio.hit();
    }
  }

  function update(dt) {
    Effects.updateStars(dt, w, h, state === "play" ? 28 : 10);
    if (state !== "play" || !player) return;

    survivalTime += dt;
    if (shakeTime > 0) shakeTime -= dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
    if (player.dashActive > 0) player.dashActive -= dt;
    if (gemComboTimer > 0) {
      gemComboTimer -= dt;
      if (gemComboTimer <= 0) gemCombo = 0;
    }

    UI.updateDashButton(player.dashCd);

    if (player.regen > 0 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + player.regen * dt);
    }

    if (survivalTime >= nextBossTime) {
      spawnEnemy(true);
      nextBossTime += 60;
    }

    // Bewegung
    let moveX = 0, moveY = 0;
    if (joyStart && joyCurr) {
      const dx = joyCurr.x - joyStart.x;
      const dy = joyCurr.y - joyStart.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const mag = Math.min(1, dist / 46);
        moveX = (dx / dist) * mag;
        moveY = (dy / dist) * mag;
      }
    } else {
      if (keys["KeyW"] || keys["ArrowUp"]) moveY -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) moveY += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;
      const len = Math.hypot(moveX, moveY);
      if (len > 0.01) { moveX /= len; moveY /= len; }
    }

    const speedMult = player.dashActive > 0 ? 2.65 : 1.0;
    player.x = Math.max(player.r + 6, Math.min(w - player.r - 6, player.x + moveX * player.speed * speedMult * dt));
    player.y = Math.max(player.r + 48, Math.min(h - player.r - 6, player.y + moveY * player.speed * speedMult * dt));

    if (Math.hypot(moveX, moveY) > 0.15 && Math.random() < 0.65) {
      Effects.spawnParticles(player.x - moveX * 12, player.y - moveY * 12, player.color, 1, 55);
    }

    // Orbit-Klingen
    if (player.orbitBlades > 0) {
      player.orbitAngle += 3.6 * dt;
      const orbitR = 54;
      for (let b = 0; b < player.orbitBlades; b++) {
        const ang = player.orbitAngle + (b * Math.PI * 2) / player.orbitBlades;
        const bx = player.x + Math.cos(ang) * orbitR;
        const by = player.y + Math.sin(ang) * orbitR;

        for (let eb = enemyBullets.length - 1; eb >= 0; eb--) {
          if (Math.hypot(enemyBullets[eb].x - bx, enemyBullets[eb].y - by) < 16) {
            Effects.spawnParticles(enemyBullets[eb].x, enemyBullets[eb].y, "#38bdf8", 4, 90);
            enemyBullets.splice(eb, 1);
          }
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          if (Math.hypot(en.x - bx, en.y - by) < en.r + 11 && (!en.bladeCd || en.bladeCd <= 0)) {
            en.bladeCd = 0.28;
            damageEnemy(en, player.damage * 0.75, false);
          }
        }
      }
    }

    // Tesla-Kettenblitze
    if (player.teslaLevel > 0) {
      teslaTimer -= dt;
      if (teslaTimer <= 0 && enemies.length > 0) {
        teslaTimer = Math.max(0.85, 2.1 - player.teslaLevel * 0.22);
        const maxTargets = 2 + player.teslaLevel;
        let currX = player.x, currY = player.y;
        const hitSet = new Set();
        const pts = [{ x: currX, y: currY }];

        for (let t = 0; t < maxTargets; t++) {
          let best = null, bestD = 230;
          for (const en of enemies) {
            if (hitSet.has(en)) continue;
            const d = Math.hypot(en.x - currX, en.y - currY);
            if (d < bestD) { bestD = d; best = en; }
          }
          if (!best) break;
          hitSet.add(best);
          pts.push({ x: best.x, y: best.y });
          currX = best.x;
          currY = best.y;
          damageEnemy(best, player.damage * (0.7 + player.teslaLevel * 0.15), false);
        }
        if (pts.length > 1) Effects.addLightning(pts, 0.16);
      }
    }

    // Primärwaffe Auto-Fire
    fireTimer -= dt;
    if (fireTimer <= 0 && enemies.length > 0) {
      let nearest = null, bestDist = 480;
      for (const en of enemies) {
        const d = Math.hypot(en.x - player.x, en.y - player.y);
        if (d < bestDist) { bestDist = d; nearest = en; }
      }
      if (nearest) {
        const baseAng = Math.atan2(nearest.y - player.y, nearest.x - player.x);
        const spread = 0.14;
        for (let i = 0; i < player.multiShot; i++) {
          const offset = (i - (player.multiShot - 1) / 2) * spread;
          const a = baseAng + offset;
          bullets.push({
            x: player.x,
            y: player.y,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            life: 1.05,
            pierceLeft: player.pierce,
            hitIds: new Set()
          });
        }
        Audio.shoot();
        fireTimer = player.fireRate;
      }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) bullets.splice(i, 1);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const batch = survivalTime > 45 ? 2 : 1;
      for (let k = 0; k < batch; k++) spawnEnemy(false);
      spawnTimer = Math.max(0.24, 0.92 - survivalTime * 0.008);
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (en.hitFlash > 0) en.hitFlash -= dt;
      if (en.bladeCd > 0) en.bladeCd -= dt;

      const dx = player.x - en.x;
      const dy = player.y - en.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.01) {
        if (en.type === "shooter" && dist < 210) {
          en.x += (-dy / dist) * en.speed * 0.45 * dt;
          en.y += (dx / dist) * en.speed * 0.45 * dt;
        } else {
          en.x += (dx / dist) * en.speed * dt;
          en.y += (dy / dist) * en.speed * dt;
        }
      }

      if (en.shootCd !== undefined) {
        en.shootCd -= dt;
        if (en.shootCd <= 0) {
          if (en.type === "boss") {
            en.shootCd = 2.6;
            for (let k = 0; k < 10; k++) {
              const a = (k * Math.PI * 2) / 10 + survivalTime;
              enemyBullets.push({ x: en.x, y: en.y, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195, life: 3.2 });
            }
          } else {
            en.shootCd = 2.5;
            const a = Math.atan2(player.y - en.y, player.x - en.x);
            enemyBullets.push({ x: en.x, y: en.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 2.5 });
          }
        }
      }

      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (b.hitIds.has(en)) continue;
        if (Math.hypot(en.x - b.x, en.y - b.y) < en.r + 6) {
          b.hitIds.add(en);
          const isCrit = Math.random() < player.crit;
          damageEnemy(en, player.damage * (isCrit ? 2.5 : 1), isCrit);

          if (b.pierceLeft > 0) b.pierceLeft--;
          else bullets.splice(j, 1);

          if (!enemies[i]) break;
        }
      }

      if (enemies[i] && player.invuln <= 0 && dist < en.r + player.r - 2) {
        player.hp -= en.type === "boss" ? 32 : 16;
        player.invuln = 0.55;
        Audio.hurt();
        addShake(7, 0.22);
        Effects.spawnParticles(player.x, player.y, "#f43f5e", 10, 160);
        if (player.hp <= 0) {
          player.hp = 0;
          endRun();
          return;
        }
      }
    }

    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const eb = enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (player.invuln <= 0 && Math.hypot(eb.x - player.x, eb.y - player.y) < player.r + 5) {
        enemyBullets.splice(i, 1);
        player.hp -= 14;
        player.invuln = 0.5;
        Audio.hurt();
        addShake(6, 0.18);
        if (player.hp <= 0) {
          player.hp = 0;
          endRun();
          return;
        }
      }
    }

    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const d = Math.hypot(dx, dy);
      if (g.magnetized || d < player.magnet) {
        g.magnetized = true;
        if (d > 0.01) {
          g.x += (dx / d) * 390 * dt;
          g.y += (dy / d) * 390 * dt;
        }
      }
      if (d < player.r + 10) {
        player.xp += g.val;
        gems.splice(i, 1);
        gemCombo++;
        gemComboTimer = 0.75;
        Audio.gem(gemCombo);

        if (player.xp >= player.nextXp) {
          player.xp -= player.nextXp;
          player.level++;
          player.nextXp = Math.round(player.nextXp * 1.42 + 2);
          openLevelUp();
          return;
        }
      }
    }

    Effects.updateAll(dt);
  }

  function drawPolygon(x, y, r, sides, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function draw() {
    ctx.fillStyle = "#060913";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
    }

    Effects.drawBackground(ctx, w, h);

    if (player && state !== "menu") {
      for (const g of gems) {
        ctx.fillStyle = g.val > 1 ? "#facc15" : "#34d399";
        drawPolygon(g.x, g.y, g.val > 1 ? 7 : 5, 4, Math.PI / 4);
        ctx.fill();
      }

      ctx.fillStyle = "#fde047";
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#fb7185";
      for (const eb of enemyBullets) {
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      let activeBoss = null;
      for (const en of enemies) {
        if (en.type === "boss") activeBoss = en;
        ctx.fillStyle = en.hitFlash > 0 ? "#ffffff" : en.color;

        if (en.type === "tank" || en.type === "boss") {
          drawPolygon(en.x, en.y, en.r, 6, survivalTime * 0.8);
          ctx.fill();
        } else if (en.type === "shooter") {
          drawPolygon(en.x, en.y, en.r, 4, 0);
          ctx.fill();
        } else {
          const ang = Math.atan2(player.y - en.y, player.x - en.x);
          drawPolygon(en.x, en.y, en.r, 3, ang);
          ctx.fill();
        }
      }

      if (player.orbitBlades > 0) {
        const orbitR = 54;
        for (let b = 0; b < player.orbitBlades; b++) {
          const ang = player.orbitAngle + (b * Math.PI * 2) / player.orbitBlades;
          const bx = player.x + Math.cos(ang) * orbitR;
          const by = player.y + Math.sin(ang) * orbitR;
          ctx.fillStyle = "#38bdf8";
          drawPolygon(bx, by, 9, 4, ang * 2);
          ctx.fill();
        }
      }

      const blink = player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0;
      if (!blink) {
        ctx.fillStyle = player.color;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.r - 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(player.x - 20, player.y + 21, 40, 5);
      ctx.fillStyle = player.hp / player.maxHp > 0.35 ? "#22c55e" : "#ef4444";
      ctx.fillRect(player.x - 20, player.y + 21, 40 * (player.hp / player.maxHp), 5);

      Effects.drawForeground(ctx);

      // XP-Leiste & HUD
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, 10);
      ctx.fillStyle = "#34d399";
      ctx.fillRect(0, 0, w * (player.xp / player.nextXp), 10);

      ctx.textAlign = "left";
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 15px system-ui";
      ctx.fillText(`LVL ${player.level}  •  ${Math.floor(survivalTime)}s`, 14, 32);

      ctx.fillStyle = "#facc15";
      ctx.font = "700 13px system-ui";
      ctx.fillText(`KILLS: ${kills}   |   +${runCredits} CR`, 14, 50);

      if (activeBoss) {
        const bw = Math.min(w - 40, 320);
        const bx = (w - bw) / 2;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(bx, 64, bw, 10);
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(bx, 64, bw * Math.max(0, activeBoss.hp / activeBoss.maxHp), 10);
        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "center";
        ctx.font = "800 11px system-ui";
        ctx.fillText("DREADNOUGHT BOSS", w / 2, 60);
      }
    }

    if (joyStart && joyCurr && state === "play") {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joyStart.x, joyStart.y, 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
      ctx.beginPath();
      ctx.arc(joyCurr.x, joyCurr.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function bindEvents() {
    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      Audio.unlock();
      if (state === "play" && joyPointerId === null) {
        joyPointerId = e.pointerId;
        joyStart = { x: e.clientX, y: e.clientY };
        joyCurr = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (state === "play" && e.pointerId === joyPointerId && joyStart) {
        joyCurr = { x: e.clientX, y: e.clientY };
      }
    });

    const releaseJoy = (e) => {
      if (e.pointerId === joyPointerId) {
        joyPointerId = null;
        joyStart = null;
        joyCurr = null;
      }
    };
    window.addEventListener("pointerup", releaseJoy);
    window.addEventListener("pointercancel", releaseJoy);

    window.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if ((e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") && state === "play") {
        triggerDash();
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        if (state === "play") {
          state = "pause";
          UI.setOverlay("pauseOverlay", false);
        } else if (state === "pause") {
          state = "play";
          UI.setOverlay(null, true);
        }
      }
      if (state === "levelup" && ["Digit1", "Digit2", "Digit3"].includes(e.code)) {
        const idx = Number(e.code.replace("Digit", "")) - 1;
        const cards = document.querySelectorAll("#levelupGrid .lu-card");
        if (cards[idx]) cards[idx].click();
      }
    });
    window.addEventListener("keyup", (e) => { keys[e.code] = false; });

    document.getElementById("startBtn").addEventListener("click", startRun);
    document.getElementById("toHangarBtn").addEventListener("click", () => {
      state = "menu";
      UI.renderHangar();
      UI.setOverlay("menuOverlay", false);
    });
    document.getElementById("pauseBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (state === "play") {
        state = "pause";
        UI.setOverlay("pauseOverlay", false);
      }
    });
    document.getElementById("resumeBtn").addEventListener("click", () => {
      state = "play";
      UI.setOverlay(null, true);
    });
    document.getElementById("abortBtn").addEventListener("click", endRun);
    document.getElementById("muteBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      Audio.unlock();
      UI.updateMuteButton(Audio.toggleMute());
    });
    document.getElementById("dashBtn").addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      Audio.unlock();
      triggerDash();
    });
  }

  bindEvents();
  UI.renderHangar();
  requestAnimationFrame(loop);

  return { startRun };
})();
