const UIManager = (() => {
  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function initTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });
  }

  function formatTime(sec) {
    const s = Math.floor(sec);
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function renderMenu(saveData, onUpdate) {
    document.getElementById('totalCredits').textContent = saveData.credits;

    const pInfo = StorageManager.getPilotLevelInfo(saveData.pilotXp);
    document.getElementById('pilotRankLabel').textContent = `${pInfo.title.toUpperCase()} LV.${pInfo.lv}`;
    document.getElementById('pilotXpFill').style.width = `${(pInfo.currentXp / pInfo.nextXp) * 100}%`;
    document.getElementById('pilotXpText').textContent = `${pInfo.currentXp} / ${pInfo.nextXp} XP`;

    // Daily Bonus Button
    const dailyBtn = document.getElementById('dailyBonusBtn');
    const claimedToday = saveData.daily.lastClaimDate === StorageManager.todayStr();
    dailyBtn.textContent = claimedToday ? `STREAK: ${saveData.daily.streak}D ✓` : `TAGES-BONUS (${saveData.daily.streak + 1}D)`;
    dailyBtn.disabled = claimedToday;

    // Modes
    const modeGrid = document.getElementById('modeGrid');
    modeGrid.innerHTML = '';
    Object.values(GAME_CONFIG.MODES).forEach(mode => {
      const rec = saveData.records[mode.id] || 0;
      const card = document.createElement('div');
      card.className = 'card' + (saveData.selectedMode === mode.id ? ' selected' : '');
      card.innerHTML = `
        <div class="card-title"><span>${mode.name}</span><span class="card-tag">${mode.tag}</span></div>
        <div class="card-desc">${mode.desc}</div>
        <div class="card-meta">Rekord: ${formatTime(rec)}</div>
      `;
      card.onclick = () => {
        saveData.selectedMode = mode.id;
        StorageManager.save(saveData);
        onUpdate();
      };
      modeGrid.appendChild(card);
    });

    // Ships
    const shipGrid = document.getElementById('shipGrid');
    shipGrid.innerHTML = '';
    Object.values(GAME_CONFIG.SHIPS).forEach(ship => {
      const unlocked = saveData.unlockedShips.includes(ship.id);
      const selected = saveData.selectedShip === ship.id;
      const card = document.createElement('div');
      card.className = 'card' + (selected ? ' selected' : '');
      card.innerHTML = `
        <div class="card-title"><span style="color:${ship.color}">${ship.name}</span><span class="card-tag">${unlocked ? (selected ? 'AKTIV' : 'BEREIT') : ship.cost + ' CR'}</span></div>
        <div class="card-desc">${ship.desc}</div>
        <div class="card-meta">HP ${ship.hp} | Tempo ${ship.speed} | DMG x${ship.dmgMult}</div>
      `;
      card.onclick = () => {
        if (unlocked) {
          saveData.selectedShip = ship.id;
          StorageManager.save(saveData);
          onUpdate();
        } else if (saveData.credits >= ship.cost) {
          saveData.credits -= ship.cost;
          saveData.unlockedShips.push(ship.id);
          saveData.selectedShip = ship.id;
          StorageManager.save(saveData);
          showToast(`Schiff freigeschaltet: ${ship.name}!`);
          onUpdate();
        } else {
          showToast('Nicht genug Credits!');
        }
      };
      shipGrid.appendChild(card);
    });

    // Permanent Upgrades
    const upgradeGrid = document.getElementById('upgradeGrid');
    upgradeGrid.innerHTML = '';
    GAME_CONFIG.PERM_UPGRADES.forEach(upg => {
      const lv = saveData.upgrades[upg.id] || 0;
      const maxed = lv >= upg.max;
      const cost = Math.round(upg.baseCost * Math.pow(upg.scale, lv));
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="card-title"><span>${upg.name}</span><span class="card-tag">LV ${lv}/${upg.max}</span></div>
        <div class="card-desc">${upg.desc}</div>
        <button class="btn" ${maxed || saveData.credits < cost ? 'disabled' : ''}>${maxed ? 'MAX' : cost + ' CR'}</button>
      `;
      card.querySelector('button').onclick = (e) => {
        e.stopPropagation();
        if (!maxed && saveData.credits >= cost) {
          saveData.credits -= cost;
          saveData.upgrades[upg.id] = lv + 1;
          StorageManager.save(saveData);
          onUpdate();
        }
      };
      upgradeGrid.appendChild(card);
    });

    // Daily Bounties
    const bountyList = document.getElementById('bountyList');
    bountyList.innerHTML = '';
    saveData.daily.bounties.forEach(b => {
      const done = b.progress >= b.target;
      const pct = Math.min(100, (b.progress / b.target) * 100);
      const row = document.createElement('div');
      row.className = 'mission-item';
      row.innerHTML = `
        <div class="mission-info">
          <div class="mission-title">${b.title} (${Math.min(b.progress, b.target)}/${b.target})</div>
          <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
        </div>
        <button class="btn ${done && !b.claimed ? 'btn-success' : ''}" ${!done || b.claimed ? 'disabled' : ''}>
          ${b.claimed ? 'ERHALTEN' : '+' + b.reward + ' CR'}
        </button>
      `;
      row.querySelector('button').onclick = () => {
        if (done && !b.claimed) {
          b.claimed = true;
          saveData.credits += b.reward;
          saveData.pilotXp += 120;
          StorageManager.save(saveData);
          showToast(`Kopfgeld eingelöst: +${b.reward} CR!`);
          onUpdate();
        }
      };
      bountyList.appendChild(row);
    });

    // Achievements
    const achList = document.getElementById('achievementList');
    achList.innerHTML = '';
    GAME_CONFIG.ACHIEVEMENTS.forEach(ach => {
      const val = saveData.stats[ach.stat] || 0;
      const done = val >= ach.target;
      const claimed = saveData.claimedAchievements.includes(ach.id);
      const pct = Math.min(100, (val / ach.target) * 100);
      const row = document.createElement('div');
      row.className = 'mission-item';
      row.innerHTML = `
        <div class="mission-info">
          <div class="mission-title">${ach.title} – <span class="muted">${ach.desc}</span></div>
          <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
        </div>
        <button class="btn ${done && !claimed ? 'btn-accent' : ''}" ${!done || claimed ? 'disabled' : ''}>
          ${claimed ? 'FERTIG' : '+' + ach.reward + ' CR'}
        </button>
      `;
      row.querySelector('button').onclick = () => {
        if (done && !claimed) {
          saveData.claimedAchievements.push(ach.id);
          saveData.credits += ach.reward;
          saveData.pilotXp += 200;
          StorageManager.save(saveData);
          showToast(`Erfolg freigeschaltet: ${ach.title}!`);
          onUpdate();
        }
      };
      achList.appendChild(row);
    });

    const curShip = GAME_CONFIG.SHIPS[saveData.selectedShip];
    const curMode = GAME_CONFIG.MODES[saveData.selectedMode];
    document.getElementById('selectedSummary').textContent = `Schiff: ${curShip.name} | Modus: ${curMode.name} (${curMode.tag})`;
  }

  return { showToast, initTabs, formatTime, renderMenu };
})();
