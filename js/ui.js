window.CS = window.CS || {};

window.CS.UI = (() => {
  const { SHIPS, HANGAR_UPGRADES, RUN_UPGRADES } = window.CS.Config;
  const Storage = window.CS.Storage;
  const Audio = window.CS.Audio;

  function setOverlay(overlayId, isPlaying) {
    ["menuOverlay", "levelupOverlay", "pauseOverlay", "gameoverOverlay"].forEach(id => {
      document.getElementById(id).classList.remove("active");
    });
    if (overlayId) {
      document.getElementById(overlayId).classList.add("active");
    }
    document.getElementById("pauseBtn").classList.toggle("hidden", !isPlaying);
    document.getElementById("dashBtn").style.display = isPlaying ? "flex" : "none";
  }

  function renderHangar() {
    const save = Storage.data;
    document.getElementById("menuCredits").textContent = save.credits;
    document.getElementById("menuBest").textContent = `${Math.floor(save.bestTime)}s`;

    const shipGrid = document.getElementById("shipGrid");
    shipGrid.innerHTML = "";
    SHIPS.forEach(ship => {
      const unlocked = save.unlockedShips.includes(ship.id);
      const selected = save.selectedShip === ship.id;
      const card = document.createElement("div");
      card.className = "ship-card" + (selected ? " selected" : "");
      card.innerHTML = `
        <div class="ship-name" style="color:${ship.color}">${ship.name}</div>
        <div class="ship-desc">${ship.desc}</div>
        <div class="ship-price">${unlocked ? (selected ? "AKTIV" : "AUSWÄHLEN") : ship.price + " CR"}</div>
      `;
      card.addEventListener("click", () => {
        Audio.unlock();
        const res = Storage.selectOrBuyShip(ship.id);
        if (res.ok) {
          res.unlockedNow ? Audio.levelup() : Audio.buy();
          renderHangar();
        }
      });
      shipGrid.appendChild(card);
    });

    const hangarList = document.getElementById("hangarList");
    hangarList.innerHTML = "";
    HANGAR_UPGRADES.forEach(item => {
      const lvl = save.upgrades[item.key] || 0;
      const isMax = lvl >= item.max;
      const cost = Storage.getHangarCost(item);

      const row = document.createElement("div");
      row.className = "upg-row";
      row.innerHTML = `
        <div class="upg-info">
          <strong>${item.name} <span style="color:#38bdf8;">(Stufe ${lvl}/${item.max})</span></strong>
          <span>${item.desc}</span>
        </div>
      `;

      const btn = document.createElement("button");
      btn.className = "buy-btn";
      btn.textContent = isMax ? "MAX" : `${cost} CR`;
      btn.disabled = isMax || save.credits < cost;
      btn.addEventListener("click", () => {
        Audio.unlock();
        if (Storage.buyHangarUpgrade(item.key)) {
          Audio.buy();
          renderHangar();
        }
      });

      row.appendChild(btn);
      hangarList.appendChild(row);
    });
  }

  function renderLevelUp(player, onSelect) {
    const available = RUN_UPGRADES.filter(u => (player.levels[u.id] || 0) < u.max);
    const pool = (available.length > 0 ? available : RUN_UPGRADES)
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const grid = document.getElementById("levelupGrid");
    grid.innerHTML = "";
    pool.forEach(upg => {
      const curLvl = player.levels[upg.id] || 0;
      const btn = document.createElement("button");
      btn.className = "lu-card";
      btn.innerHTML = `
        <div>
          <div class="lu-title">${upg.title}</div>
          <div class="lu-desc">${upg.desc}</div>
        </div>
        <div class="lu-lvl">Stufe ${curLvl + 1}</div>
      `;
      btn.addEventListener("click", () => {
        upg.apply(player);
        player.levels[upg.id] = curLvl + 1;
        onSelect();
      });
      grid.appendChild(btn);
    });
  }

  function showGameOver({ survivalTime, kills, level, totalEarned }) {
    document.getElementById("goTime").textContent = `${Math.floor(survivalTime)}s`;
    document.getElementById("goKills").textContent = kills;
    document.getElementById("goLevel").textContent = level;
    document.getElementById("goCredits").textContent = `+${totalEarned} CR`;
    setOverlay("gameoverOverlay", false);
  }

  function updateDashButton(dashCd) {
    const dashBtn = document.getElementById("dashBtn");
    const dashSub = document.getElementById("dashSub");
    if (dashCd > 0) {
      dashBtn.classList.add("cooldown");
      dashSub.textContent = dashCd.toFixed(1) + "s";
    } else {
      dashBtn.classList.remove("cooldown");
      dashSub.textContent = "BEREIT";
    }
  }

  function updateMuteButton(isMuted) {
    document.getElementById("muteBtn").textContent = isMuted ? "TON: AUS" : "TON: AN";
  }

  return {
    setOverlay,
    renderHangar,
    renderLevelUp,
    showGameOver,
    updateDashButton,
    updateMuteButton
  };
})();
