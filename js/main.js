(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W = canvas.width = window.innerWidth;
  let H = canvas.height = window.innerHeight;

  window.addEventListener('resize', () => {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  });

  let saveData = StorageManager.load();
  let state = 'MENU'; // 'MENU' | 'PLAYING' | 'LEVELUP' | 'PAUSED' | 'GAMEOVER'
  let lastTime = 0;

  // Input state (Keyboard + Multi-Touch Virtual Joystick)
  const keys = {};
  const joy = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };

  window.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === 'Space' && state === 'PLAYING') triggerDash();
    if (e.key.toLowerCase() === 'e' && state === 'PLAYING') triggerOverdrive();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  canvas.addEventListener('touchstart', e => {
    if (state !== 'PLAYING') return;
    for (const t of e.changedTouches) {
      if (!joy.active) {
        joy.active = true;
        joy.id = t.identifier;
        joy.startX = t.clientX;
        joy.startY = t.clientY;
        joy.dx = 0;
        joy.dy = 0;
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', e => {
    if (!joy.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        const rx = t.clientX - joy.startX;
        const ry = t.clientY - joy.startY;
        const dist = Math.hypot(rx, ry);
        const maxR = 55;
        if (dist > 6) {
          const clamp = Math.min(dist, maxR) / dist;
          joy.dx = (rx * clamp) / maxR;
          joy.dy = (ry * clamp) / maxR;
        } else {
          joy.dx = 0; joy.dy = 0;
        }
      }
    }
  }, { passive: true });

  function endTouch(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
      }
    }
  }
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  // Run Data
  let run = null;

  function startRun() {
    const mode = GAME_CONFIG.MODES[saveData.selectedMode];
    const ship = GAME_CONFIG.SHIPS[saveData.selectedShip];
    const upg = saveData.upgrades;

    const maxHp = mode.oneHit ? 1 : ship.hp + upg.armor * 15;
    run = {
      mode,
      ship,
      time: 0,
      kills: 0,
      credits: 0,
      rerolls: 2,
      spawnTimer: 0.6,
      bossTimer: mode.bossInterval,
      supplyTimer: mode.id === 'bossrush' ? 12 : 24,
      novaTimer: 0,
      shootTimer: 0,
      railTimer: 0,
      bladeAngle: 0,
      shockwaveRadius: 0,
      player: {
        x: W / 2, y: H / 2, radius: 15,
        hp: maxHp, maxHp,
        speed: ship.speed * (1 + upg.thruster * 0.05),
        dmgMult: ship.dmgMult * mode.dmgMult * (1 + upg.might * 0.08),
        pickupRadius: 68 * (1 + upg.magnet * 0.18),
        creditMult: mode.mult * (1 + upg.greed * 0.10),
        xp: 0, nextXp: 35, lv: 1,
        dashCd: 0, dashTime: 0, invuln: 0,
        overdrive: 0, // 0..100
        atkSpeedMult: 1, areaMult: 1, regen: 0, odChargeMult: 1
      },
      weapons: {
        [ship.startWeapon]: { lv: 1, evolved: false }
      },
      enemies: [],
      bullets: [],
      enemyBullets: [],
      pickups: [],
      particles: []
    };

    document.getElementById('hudModeBadge').textContent = mode.name.toUpperCase();
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('gameOverOverlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    updateWeaponBar();
    state = 'PLAYING';
  }

  function triggerDash() {
    if (!run || run.player.dashCd > 0) return;
    run.player.dashTime = 0.18;
    run.player.invuln = 0.28;
    run.player.dashCd = 2.4;
    SoundFX.dash();
  }

  function triggerOverdrive() {
    if (!run || run.player.overdrive < 100) return;
    run.player.overdrive = 0;
    run.player.invuln = 1.4;
    run.shockwaveRadius = 20;
    run.enemyBullets = [];
    SoundFX.overdrive();
    UIManager.showToast('OVERDRIVE ZÜNDUNG!');

    saveData.stats.odUses += 1;
    updateBounty('od', 1);

    for (const e of run.enemies) {
      e.hp -= 180 * run.player.dmgMult;
    }
    spawnBurst(run.player.x, run.player.y, '#ff9f1c', 36);
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 190;
      run.particles.push(new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, color, 0.45 + Math.random() * 0.3, 3));
    }
  }

  function spawnEnemy(forcedType = null) {
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (edge === 0) { x = Math.random() * W; y = -25; }
    else if (edge === 1) { x = W + 25; y = Math.random() * H; }
    else if (edge === 2) { x = Math.random() * W; y = H + 25; }
    else { x = -25; y = Math.random() * H; }

    let type = forcedType;
    if (!type) {
      const r = Math.random();
      if (run.time > 25 && r < 0.2) type = 'splitter';
      else if (run.time > 15 && r < 0.38) type = 'shooter';
      else type = 'chaser';
    }
    const scale = 1 + run.time / 95;
    run.enemies.push(new Enemy(x, y, type, scale));
  }

  function updateBounty(type, amount, absolute = false) {
    for (const b of saveData.daily.bounties) {
      if (b.type === type && !b.claimed) {
        b.progress = absolute ? Math.max(b.progress, amount) : b.progress + amount;
      }
    }
  }

  function updateWeaponBar() {
    const bar = document.getElementById('weaponBar');
    bar.innerHTML = '';
    Object.entries(run.weapons).forEach(([id, info]) => {
      const cfg = GAME_CONFIG.WEAPONS[id];
      const chip = document.createElement('div');
      chip.className = 'weapon-chip' + (info.evolved ? ' evolved' : '');
      chip.textContent = info.evolved ? `★ ${cfg.evolvedName}` : `${cfg.name} Lv.${info.lv}`;
      bar.appendChild(chip);
    });
  }

  function openLevelUp() {
    state = 'LEVELUP';
    SoundFX.levelUp();
    document.getElementById('rerollCount').textContent = run.rerolls;
    document.getElementById('rerollBtn').disabled = run.rerolls <= 0;

    const pool = [];
    // Weapon upgrades & evolutions
    Object.values(GAME_CONFIG.WEAPONS).forEach(w => {
      const owned = run.weapons[w.id];
      if (!owned) {
        pool.push({ kind: 'new_weapon', id: w.id, title: `NEU: ${w.name}`, desc: w.desc, evolve: false });
      } else if (owned.lv < w.maxLv) {
        pool.push({ kind: 'upg_weapon', id: w.id, title: `${w.name} → Lv.${owned.lv + 1}`, desc: 'Erhöht Schaden und Projektilanzahl.', evolve: false });
      } else if (!owned.evolved && w.evolvesTo) {
        pool.push({ kind: 'evolve_weapon', id: w.id, title: `★ ${w.evolvedName}`, desc: w.evolvedDesc, evolve: true });
      }
    });

    // Passives
    GAME_CONFIG.PASSIVES.forEach(p => {
      pool.push({ kind: 'passive', id: p.id, title: p.name, desc: p.desc, evolve: false });
    });

    // Pick 3 random choices
    pool.sort(() => Math.random() - 0.5);
    const choices = pool.slice(0, 3);

    const grid = document.getElementById('upgradeChoices');
    grid.innerHTML = '';
    choices.forEach(ch => {
      const card = document.createElement('div');
      card.className = 'card' + (ch.evolve ? ' evolve-card' : '');
      card.innerHTML = `
        <div class="card-title"><span>${ch.title}</span></div>
        <div class="card-desc">${ch.desc}</div>
      `;
      card.onclick = () => applyChoice(ch);
      grid.appendChild(card);
    });

    document.getElementById('levelUpOverlay').classList.remove('hidden');
  }

  function applyChoice(ch) {
    if (ch.kind === 'new_weapon') {
      run.weapons[ch.id] = { lv: 1, evolved: false };
    } else if (ch.kind === 'upg_weapon') {
      run.weapons[ch.id].lv += 1;
    } else if (ch.kind === 'evolve_weapon') {
      run.weapons[ch.id].evolved = true;
      UIManager.showToast(`Waffen-Evolution: ${GAME_CONFIG.WEAPONS[ch.id].evolvedName}!`);
    } else if (ch.kind === 'passive') {
      if (ch.id === 'atkSpeed') run.player.atkSpeedMult += 0.15;
      if (ch.id === 'area') run.player.areaMult += 0.18;
      if (ch.id === 'regen') run.player.regen += 1.5;
      if (ch.id === 'odCharge') run.player.odChargeMult += 0.25;
    }
    updateWeaponBar();
    document.getElementById('levelUpOverlay').classList.add('hidden');
    state = 'PLAYING';
  }

  function update(dt) {
    if (state !== 'PLAYING' || !run) return;
    const p = run.player;
    run.time += dt;
    updateBounty('survive', Math.floor(run.time), true);

    // Cooldowns & Regen
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
    if (run.shockwaveRadius > 0) {
      run.shockwaveRadius += 950 * dt;
      if (run.shockwaveRadius > Math.max(W, H)) run.shockwaveRadius = 0;
    }

    // Movement
    let mx = joy.dx, my = joy.dy;
    if (keys['w'] || keys['arrowup']) my -= 1;
    if (keys['s'] || keys['arrowdown']) my += 1;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }

    const spd = p.speed * (p.dashTime > 0 ? 2.4 : 1);
    p.x = Math.max(18, Math.min(W - 18, p.x + mx * spd * dt));
    p.y = Math.max(18, Math.min(H - 18, p.y + my * spd * dt));

    // Spawning
    run.spawnTimer -= dt * run.mode.spawnRateMult * (1 + run.time / 90);
    if (run.spawnTimer <= 0) {
      spawnEnemy();
      run.spawnTimer = 0.72;
    }

    run.bossTimer -= dt;
    if (run.bossTimer <= 0) {
      spawnEnemy('boss');
      UIManager.showToast('WARNUNG: Dreadnought-Boss gesichtet!');
      run.bossTimer = run.mode.bossInterval;
    }

    run.supplyTimer -= dt;
    if (run.supplyTimer <= 0) {
      run.pickups.push(new Pickup(60 + Math.random() * (W - 120), 60 + Math.random() * (H - 120), 'supply'));
      UIManager.showToast('Supply Pod abgeworfen!');
      run.supplyTimer = run.mode.id === 'bossrush' ? 14 : 26;
    }

    // Weapons Firing
    fireWeapons(dt);

    // Update Bullets
    for (let i = run.bullets.length - 1; i >= 0; i--) {
      const b = run.bullets[i];
      b.update(dt, run.enemies);
      if (b.life <= 0) { run.bullets.splice(i, 1); continue; }
      for (const e of run.enemies) {
        if (!b.hitSet.has(e.id) && Math.hypot(e.x - b.x, e.y - b.y) < e.radius + b.radius) {
          e.hp -= b.dmg;
          b.hitSet.add(e.id);
          b.pierce -= 1;
          SoundFX.hit();
          if (b.pierce <= 0) { run.bullets.splice(i, 1); break; }
        }
      }
    }

    // Update Enemy Bullets
    for (let i = run.enemyBullets.length - 1; i >= 0; i--) {
      const eb = run.enemyBullets[i];
      eb.update(dt);
      if (eb.life <= 0) { run.enemyBullets.splice(i, 1); continue; }
      if (Math.hypot(eb.x - p.x, eb.y - p.y) < eb.radius + p.radius) {
        run.enemyBullets.splice(i, 1);
        damagePlayer(eb.dmg);
      }
    }

    // Update Enemies
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      e.update(dt, p, run.enemyBullets);

      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius) {
        damagePlayer(e.type === 'boss' ? 28 : 14);
      }

      if (e.hp <= 0) {
        handleEnemyDeath(e);
        run.enemies.splice(i, 1);
      }
    }

    // Pickups
    for (let i = run.pickups.length - 1; i >= 0; i--) {
      const pk = run.pickups[i];
      const d = Math.hypot(pk.x - p.x, pk.y - p.y);
      if (d < p.pickupRadius) {
        pk.x += ((p.x - pk.x) / Math.max(1, d)) * 340 * dt;
        pk.y += ((p.y - pk.y) / Math.max(1, d)) * 340 * dt;
      }
      if (d < p.radius + pk.radius + 4) {
        SoundFX.pickup();
        if (pk.kind === 'xp') {
          p.xp += pk.value;
          if (p.xp >= p.nextXp) {
            p.xp -= p.nextXp;
            p.lv += 1;
            p.nextXp = Math.round(p.nextXp * 1.32);
            run.pickups.splice(i, 1);
            openLevelUp();
            return;
          }
        } else if (pk.kind === 'credit') {
          run.credits += Math.round(pk.value * p.creditMult);
        } else if (pk.kind === 'supply') {
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
          p.overdrive = Math.min(100, p.overdrive + 35);
          run.credits += Math.round(25 * p.creditMult);
          UIManager.showToast('Supply Pod: +HP, +35% Overdrive & Credits!');
        }
        run.pickups.splice(i, 1);
      }
    }

    // Particles
    for (let i = run.particles.length - 1; i >= 0; i--) {
      run.particles[i].update(dt);
      if (run.particles[i].life <= 0) run.particles.splice(i, 1);
    }

    updateHud();
  }

  function fireWeapons(dt) {
    const p = run.player;
    const nearest = getNearestEnemy(p.x, p.y);

    // 1. Pulse / Plasma-Sturm
    if (run.weapons.pulse) {
      const w = run.weapons.pulse;
      run.shootTimer -= dt * p.atkSpeedMult;
      if (run.shootTimer <= 0 && nearest) {
        run.shootTimer = w.evolved ? 0.14 : Math.max(0.22, 0.55 - w.lv * 0.06);
        const count = w.evolved ? 3 : (w.lv >= 4 ? 2 : 1);
        const baseAng = Math.atan2(nearest.y - p.y, nearest.x - p.x);
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) / 2) * 0.16;
          run.bullets.push(new Projectile({
            x: p.x, y: p.y,
            vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
            dmg: (w.evolved ? 26 : 16 + w.lv * 4) * p.dmgMult,
            radius: (w.evolved ? 7 : 5) * p.areaMult,
            color: w.evolved ? '#ff9f1c' : '#00e5ff',
            homing: w.evolved
          }));
        }
        SoundFX.shoot();
      }
    }

    // 2. Railgun / Hyper-Railgun
    if (run.weapons.railgun) {
      const w = run.weapons.railgun;
      run.railTimer -= dt * p.atkSpeedMult;
      if (run.railTimer <= 0 && nearest) {
        run.railTimer = w.evolved ? 0.85 : Math.max(0.9, 1.65 - w.lv * 0.12);
        const a = Math.atan2(nearest.y - p.y, nearest.x - p.x);
        run.bullets.push(new Projectile({
          x: p.x, y: p.y,
          vx: Math.cos(a) * 780, vy: Math.sin(a) * 780,
          dmg: (w.evolved ? 85 : 34 + w.lv * 10) * p.dmgMult,
          radius: (w.evolved ? 13 : 6) * p.areaMult,
          color: w.evolved ? '#ff3b5c' : '#e056fd',
          pierce: w.evolved ? 12 : 2 + w.lv
        }));
        SoundFX.shoot();
      }
    }

    // 3. Orbit Blades / Klingen-Vortex
    if (run.weapons.blades) {
      const w = run.weapons.blades;
      const bladeCount = w.evolved ? 5 : 1 + Math.floor(w.lv / 2);
      const orbitR = (w.evolved ? 78 : 58) * p.areaMult;
      run.bladeAngle += (w.evolved ? 5.6 : 3.2) * p.atkSpeedMult * dt;

      for (let i = 0; i < bladeCount; i++) {
        const a = run.bladeAngle + (i / bladeCount) * Math.PI * 2;
        const bx = p.x + Math.cos(a) * orbitR;
        const by = p.y + Math.sin(a) * orbitR;
        for (const e of run.enemies) {
          if (Math.hypot(e.x - bx, e.y - by) < e.radius + 12) {
            e.hp -= (w.evolved ? 95 : 42 + w.lv * 10) * p.dmgMult * dt;
          }
        }
        if (w.evolved) {
          for (let j = run.enemyBullets.length - 1; j >= 0; j--) {
            const eb = run.enemyBullets[j];
            if (Math.hypot(eb.x - bx, eb.y - by) < 16) run.enemyBullets.splice(j, 1);
          }
        }
      }
    }

    // 4. Solar-Nova
    if (run.weapons.solarnova) {
      const w = run.weapons.solarnova;
      run.novaTimer -= dt * p.atkSpeedMult;
      if (run.novaTimer <= 0) {
        run.novaTimer = Math.max(1.1, 2.2 - w.lv * 0.18);
        const novaR = (115 + w.lv * 18) * p.areaMult;
        spawnBurst(p.x, p.y, '#ffbe0b', 18);
        for (const e of run.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= novaR + e.radius) {
            e.hp -= (28 + w.lv * 9) * p.dmgMult;
          }
        }
      }
    }
  }

  function getNearestEnemy(x, y) {
    let best = null, bestD = Infinity;
    for (const e of run.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function handleEnemyDeath(e) {
    SoundFX.explosion();
    spawnBurst(e.x, e.y, e.color, e.type === 'boss' ? 28 : 10);

    run.kills += 1;
    saveData.stats.totalKills += 1;
    updateBounty('kills', 1);

    if (e.type === 'boss') {
      saveData.stats.bossKills += 1;
    }
    if (e.type === 'splitter') {
      run.enemies.push(new Enemy(e.x - 12, e.y, 'mini', 1));
      run.enemies.push(new Enemy(e.x + 12, e.y, 'mini', 1));
    }

    const gain = (e.type === 'boss' ? 25 : 4.5) * run.player.odChargeMult;
    run.player.overdrive = Math.min(100, run.player.overdrive + gain);

    run.pickups.push(new Pickup(e.x, e.y, 'xp', e.xp));
    if (Math.random() < 0.45 || e.type === 'boss') {
      run.pickups.push(new Pickup(e.x + 6, e.y - 6, 'credit', e.credits));
    }
  }

  function damagePlayer(dmg) {
    const p = run.player;
    if (p.invuln > 0) return;
    p.hp = run.mode.oneHit ? 0 : Math.max(0, p.hp - dmg);
    p.invuln = 0.55;
    spawnBurst(p.x, p.y, '#ff3b5c', 12);
    if (p.hp <= 0) endRun();
  }

  function endRun() {
    state = 'GAMEOVER';
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameOverOverlay').classList.remove('hidden');

    const gainedXp = Math.round(run.time * 2 + run.kills * 1.5);
    saveData.credits += run.credits;
    saveData.pilotXp += gainedXp;

    const prevRec = saveData.records[run.mode.id] || 0;
    const isNewRec = run.time > prevRec;
    if (isNewRec) saveData.records[run.mode.id] = run.time;
    StorageManager.save(saveData);

    document.getElementById('summaryStats').innerHTML = `
      <div><strong>Modus:</strong> ${run.mode.name}</div>
      <div><strong>Überlebenszeit:</strong> ${UIManager.formatTime(run.time)} ${isNewRec ? '<span style="color:#00e5ff">(NEUER REKORD!)</span>' : ''}</div>
      <div><strong>Eliminierungen:</strong> ${run.kills}</div>
      <div><strong>Erbeutete Credits:</strong> +${run.credits} CR</div>
      <div><strong>Piloten-XP:</strong> +${gainedXp} XP</div>
    `;
  }

  function updateHud() {
    const p = run.player;
    document.getElementById('hpBar').style.width = `${(p.hp / p.maxHp) * 100}%`;
    document.getElementById('hpText').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    document.getElementById('xpBar').style.width = `${(p.xp / p.nextXp) * 100}%`;
    document.getElementById('xpText').textContent = `LV ${p.lv}`;
    document.getElementById('timerText').textContent = UIManager.formatTime(run.time);
    document.getElementById('killsText').textContent = `KILLS: ${run.kills}`;
    document.getElementById('runCredits').textContent = run.credits;

    const odPct = Math.floor(p.overdrive);
    document.getElementById('odPercent').textContent = `${odPct}%`;
    document.getElementById('overdriveFill').style.height = `${odPct}%`;
    document.getElementById('overdriveBtn').disabled = odPct < 100;

    const dashBtn = document.getElementById('dashBtn');
    const dashStatus = document.getElementById('dashStatus');
    if (p.dashCd > 0) {
      dashBtn.classList.add('cooling');
      dashStatus.textContent = `${p.dashCd.toFixed(1)}s`;
    } else {
      dashBtn.classList.remove('cooling');
      dashStatus.textContent = 'BEREIT';
    }
  }

  function drawBackground() {
    const grad = ctx.createRadialGradient(W * 0.3, H * 0.3, 40, W * 0.5, H * 0.5, Math.max(W, H));
    grad.addColorStop(0, '#0f1c36');
    grad.addColorStop(0.55, '#091020');
    grad.addColorStop(1, '#050811');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Grid
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.04)';
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = 0; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function render() {
    drawBackground();
    if (!run || state === 'MENU') return;

    run.pickups.forEach(pk => pk.draw(ctx));
    run.bullets.forEach(b => b.draw(ctx));
    run.enemyBullets.forEach(eb => eb.draw(ctx));
    run.enemies.forEach(e => e.draw(ctx));
    run.particles.forEach(pt => pt.draw(ctx));

    // Orbit Blades visual
    if (run.weapons.blades) {
      const w = run.weapons.blades;
      const count = w.evolved ? 5 : 1 + Math.floor(w.lv / 2);
      const orbitR = (w.evolved ? 78 : 58) * run.player.areaMult;
      ctx.fillStyle = w.evolved ? '#ff9f1c' : '#2ec4b6';
      for (let i = 0; i < count; i++) {
        const a = run.bladeAngle + (i / count) * Math.PI * 2;
        const bx = run.player.x + Math.cos(a) * orbitR;
        const by = run.player.y + Math.sin(a) * orbitR;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Overdrive Shockwave
    if (run.shockwaveRadius > 0) {
      ctx.strokeStyle = '#ff9f1c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(run.player.x, run.player.y, run.shockwaveRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player Ship
    const p = run.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.fillStyle = run.ship.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(14, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Virtual Joystick indicator
    if (joy.active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.startX, joy.startY, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0);
    lastTime = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // UI Bindings
  UIManager.initTabs();
  const refreshMenu = () => UIManager.renderMenu(saveData, refreshMenu);
  refreshMenu();

  document.getElementById('dailyBonusBtn').onclick = () => {
    const today = StorageManager.todayStr();
    if (saveData.daily.lastClaimDate === today) return;
    saveData.daily.lastClaimDate = today;
    saveData.daily.streak += 1;
    const reward = 100 + Math.min(saveData.daily.streak, 7) * 25;
    saveData.credits += reward;
    saveData.pilotXp += 100;
    StorageManager.save(saveData);
    UIManager.showToast(`Tages-Bonus: +${reward} CR & +100 XP!`);
    refreshMenu();
  };

  document.getElementById('startBtn').onclick = startRun;
  document.getElementById('overdriveBtn').onclick = triggerOverdrive;
  document.getElementById('dashBtn').onclick = triggerDash;

  document.getElementById('rerollBtn').onclick = () => {
    if (run && run.rerolls > 0) {
      run.rerolls -= 1;
      openLevelUp();
    }
  };

  document.getElementById('pauseBtn').onclick = () => {
    if (state === 'PLAYING') {
      state = 'PAUSED';
      document.getElementById('pauseStats').textContent = `Zeit: ${UIManager.formatTime(run.time)} | Kills: ${run.kills} | Credits: ${run.credits}`;
      document.getElementById('pauseOverlay').classList.remove('hidden');
    }
  };

  document.getElementById('resumeBtn').onclick = () => {
    document.getElementById('pauseOverlay').classList.add('hidden');
    state = 'PLAYING';
  };

  document.getElementById('quitBtn').onclick = () => {
    document.getElementById('pauseOverlay').classList.add('hidden');
    endRun();
  };

  document.getElementById('backToMenuBtn').onclick = () => {
    document.getElementById('gameOverOverlay').classList.add('hidden');
    document.getElementById('menuOverlay').classList.remove('hidden');
    state = 'MENU';
    refreshMenu();
  };

  requestAnimationFrame(loop);
})();
