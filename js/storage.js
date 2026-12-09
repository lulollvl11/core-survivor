window.CS = window.CS || {};

window.CS.Storage = (() => {
  const { SAVE_KEY, DEFAULT_SAVE, SHIPS, HANGAR_UPGRADES } = window.CS.Config;

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SAVE));
      const parsed = JSON.parse(raw);
      return {
        ...JSON.parse(JSON.stringify(DEFAULT_SAVE)),
        ...parsed,
        upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) }
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_SAVE));
    }
  }

  const data = load();

  function persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function getHangarCost(item) {
    const lvl = data.upgrades[item.key] || 0;
    return item.baseCost + lvl * item.stepCost;
  }

  function selectOrBuyShip(shipId) {
    const ship = SHIPS.find(s => s.id === shipId);
    if (!ship) return { ok: false };

    if (data.unlockedShips.includes(shipId)) {
      data.selectedShip = shipId;
      persist();
      return { ok: true, unlockedNow: false };
    }
    if (data.credits >= ship.price) {
      data.credits -= ship.price;
      data.unlockedShips.push(shipId);
      data.selectedShip = shipId;
      persist();
      return { ok: true, unlockedNow: true };
    }
    return { ok: false };
  }

  function buyHangarUpgrade(key) {
    const item = HANGAR_UPGRADES.find(u => u.key === key);
    if (!item) return false;

    const lvl = data.upgrades[key] || 0;
    const cost = getHangarCost(item);
    if (lvl >= item.max || data.credits < cost) return false;

    data.credits -= cost;
    data.upgrades[key] = lvl + 1;
    persist();
    return true;
  }

  function recordRunResult(survivalTime, earnedCredits) {
    data.credits += earnedCredits;
    if (survivalTime > data.bestTime) {
      data.bestTime = survivalTime;
    }
    persist();
  }

  return {
    data,
    persist,
    getHangarCost,
    selectOrBuyShip,
    buyHangarUpgrade,
    recordRunResult
  };
})();
