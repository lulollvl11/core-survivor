window.CS = window.CS || {};

window.CS.Config = {
  SAVE_KEY: "core_survivor_overdrive_v1",

  DEFAULT_SAVE: {
    credits: 0,
    bestTime: 0,
    selectedShip: "interceptor",
    unlockedShips: ["interceptor"],
    upgrades: { hp: 0, dmg: 0, spd: 0, mag: 0, greed: 0 }
  },

  SHIPS: [
    {
      id: "interceptor",
      name: "Interceptor",
      color: "#38bdf8",
      price: 0,
      desc: "Ausgewogen • Schnelle Feuerrate",
      hp: 100,
      speed: 210,
      fireRate: 0.38,
      multiShot: 1,
      pierce: 0,
      crit: 0.05
    },
    {
      id: "vanguard",
      name: "Vanguard",
      color: "#f59e0b",
      price: 150,
      desc: "+40 HP • Startet mit Doppel-Laser",
      hp: 140,
      speed: 185,
      fireRate: 0.44,
      multiShot: 2,
      pierce: 0,
      crit: 0.05
    },
    {
      id: "phantom",
      name: "Phantom",
      color: "#a855f7",
      price: 350,
      desc: "+Tempo • +1 Durchschlag & Krit",
      hp: 90,
      speed: 245,
      fireRate: 0.35,
      multiShot: 1,
      pierce: 1,
      crit: 0.22
    }
  ],

  HANGAR_UPGRADES: [
    { key: "hp", name: "Titan-Hülle", desc: "+20 Start-HP pro Stufe", max: 8, baseCost: 35, stepCost: 30 },
    { key: "dmg", name: "Waffenkern", desc: "+15% Basisschaden pro Stufe", max: 8, baseCost: 40, stepCost: 35 },
    { key: "spd", name: "Ionenantrieb", desc: "+6% Tempo pro Stufe", max: 6, baseCost: 35, stepCost: 30 },
    { key: "mag", name: "Magnetfeld", desc: "+25px Sammelradius pro Stufe", max: 6, baseCost: 30, stepCost: 25 },
    { key: "greed", name: "Daten-Scanner", desc: "+20% mehr Credits pro Run", max: 6, baseCost: 45, stepCost: 40 }
  ],

  RUN_UPGRADES: [
    {
      id: "multishot",
      title: "Mehrfachschuss",
      desc: "+1 zusätzliches Projektil pro Salve",
      max: 5,
      apply(p) { p.multiShot += 1; }
    },
    {
      id: "firerate",
      title: "Overclock-Feuer",
      desc: "+22% höhere Feuerrate",
      max: 6,
      apply(p) { p.fireRate *= 0.82; }
    },
    {
      id: "damage",
      title: "Plasma-Kern",
      desc: "+28% mehr Waffenschaden",
      max: 6,
      apply(p) { p.damage *= 1.28; }
    },
    {
      id: "orbit",
      title: "Orbit-Klingen",
      desc: "+1 rotierende Energieklinge um dein Schiff",
      max: 5,
      apply(p) { p.orbitBlades += 1; }
    },
    {
      id: "tesla",
      title: "Tesla-Spule",
      desc: "Entlädt Kettenblitze auf nahe Gegner",
      max: 5,
      apply(p) { p.teslaLevel += 1; }
    },
    {
      id: "pierce",
      title: "Phasen-Munition",
      desc: "Schüsse durchschlagen +1 weiteren Gegner",
      max: 4,
      apply(p) { p.pierce += 1; }
    },
    {
      id: "crit",
      title: "Präzisions-KI",
      desc: "+15% Krit-Chance (2,5x Schaden) & +Tempo",
      max: 5,
      apply(p) { p.crit += 0.15; p.speed *= 1.07; }
    },
    {
      id: "nanobots",
      title: "Nanobot-Schild",
      desc: "+25 Max-HP, heilt 40 HP & +2 HP/Sek. Regen",
      max: 5,
      apply(p) {
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 40);
        p.regen += 2;
      }
    }
  ],

  ENEMIES: {
    drone:   { r: 13, baseHp: 16,  baseSpeed: 98,  color: "#ef4444", xpVal: 1,  crVal: 1 },
    rusher:  { r: 10, baseHp: 11,  baseSpeed: 142, color: "#fb923c", xpVal: 1,  crVal: 1 },
    tank:    { r: 20, baseHp: 52,  baseSpeed: 62,  color: "#a855f7", xpVal: 4,  crVal: 4 },
    shooter: { r: 14, baseHp: 24,  baseSpeed: 85,  color: "#ec4899", xpVal: 3,  crVal: 3 },
    boss:    { r: 34, baseHp: 340, baseSpeed: 68,  color: "#f43f5e", xpVal: 18, crVal: 25 }
  }
};
