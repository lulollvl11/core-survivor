const StorageManager = (() => {
  const KEY = 'core_survivor_overdrive_v2';

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function defaultState() {
    return {
      credits: 150,
      pilotXp: 0,
      selectedMode: 'standard',
      selectedShip: 'vanguard',
      unlockedShips: ['vanguard'],
      upgrades: { might: 0, armor: 0, thruster: 0, magnet: 0, greed: 0 },
      records: { standard: 0, overdrive: 0, bossrush: 0, glasscannon: 0 },
      stats: { totalKills: 0, bossKills: 0, odUses: 0 },
      claimedAchievements: [],
      daily: {
        lastClaimDate: '',
        streak: 0,
        bountyDate: '',
        bounties: []
      }
    };
  }

  function generateDailyBounties() {
    return [
      { id: 'b_kills', title: 'Eliminiere 120 Gegner', type: 'kills', target: 120, progress: 0, reward: 180, claimed: false },
      { id: 'b_od', title: 'Nutze 3x OVERDRIVE', type: 'od', target: 3, progress: 0, reward: 220, claimed: false },
      { id: 'b_survive', title: 'Überlebe 90s in einem Einsatz', type: 'survive', target: 90, progress: 0, reward: 250, claimed: false }
    ];
  }

  function load() {
    let data = defaultState();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        data = {
          ...data,
          ...parsed,
          upgrades: { ...data.upgrades, ...(parsed.upgrades || {}) },
          records: { ...data.records, ...(parsed.records || {}) },
          stats: { ...data.stats, ...(parsed.stats || {}) },
          daily: { ...data.daily, ...(parsed.daily || {}) }
        };
      }
    } catch (e) {}

    const today = todayStr();
    if (data.daily.bountyDate !== today || !Array.isArray(data.daily.bounties) || data.daily.bounties.length === 0) {
      data.daily.bountyDate = today;
      data.daily.bounties = generateDailyBounties();
      save(data);
    }
    return data;
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function getPilotLevelInfo(xp) {
    const lv = Math.floor(xp / 500) + 1;
    const currentXp = xp % 500;
    let title = 'Kadett';
    for (const r of GAME_CONFIG.PILOT_RANKS) {
      if (lv >= r.lv) title = r.title;
    }
    return { lv, title, currentXp, nextXp: 500 };
  }

  return { load, save, todayStr, getPilotLevelInfo };
})();
