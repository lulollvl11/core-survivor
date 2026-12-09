const GAME_CONFIG = {
  MODES: {
    standard: {
      id: 'standard',
      name: 'Standard',
      tag: '1.0x CR',
      mult: 1.0,
      desc: 'Ausgewogene Gegnerwellen und klassische Progression.',
      spawnRateMult: 1.0,
      bossInterval: 45,
      oneHit: false,
      dmgMult: 1.0
    },
    overdrive: {
      id: 'overdrive',
      name: 'Overdrive-Schwarm',
      tag: '1.5x CR',
      mult: 1.5,
      desc: 'Doppelte Gegnerwellen für maximale Action und Overdrive-Ladung.',
      spawnRateMult: 2.0,
      bossInterval: 40,
      oneHit: false,
      dmgMult: 1.0
    },
    bossrush: {
      id: 'bossrush',
      name: 'Boss-Rush',
      tag: '2.0x CR',
      mult: 2.0,
      desc: 'Alle 22 Sekunden erscheint ein Dreadnought-Boss + häufige Supply Pods.',
      spawnRateMult: 0.85,
      bossInterval: 22,
      oneHit: false,
      dmgMult: 1.1
    },
    glasscannon: {
      id: 'glasscannon',
      name: 'Glass-Cannon',
      tag: '2.5x CR',
      mult: 2.5,
      desc: '1 Treffer = Sofortiger Tod, aber +60% eigener Schaden!',
      spawnRateMult: 1.25,
      bossInterval: 35,
      oneHit: true,
      dmgMult: 1.6
    }
  },

  SHIPS: {
    vanguard: {
      id: 'vanguard',
      name: 'Vanguard',
      cost: 0,
      color: '#00e5ff',
      hp: 110,
      speed: 255,
      dmgMult: 1.0,
      startWeapon: 'pulse',
      desc: 'Allrounder-Abfangjäger mit ausgewogener Panzerung.'
    },
    interceptor: {
      id: 'interceptor',
      name: 'Phantom-X',
      cost: 450,
      color: '#2ec4b6',
      hp: 85,
      speed: 315,
      dmgMult: 1.15,
      startWeapon: 'blades',
      desc: 'Hohe Geschwindigkeit, schneller Dash und rotierende Klingen.'
    },
    titan: {
      id: 'titan',
      name: 'Aegis-Titan',
      cost: 900,
      color: '#ff9f1c',
      hp: 165,
      speed: 215,
      dmgMult: 1.2,
      startWeapon: 'railgun',
      desc: 'Schwerer Kreuzer mit Durchschlags-Railgun und dicker Hülle.'
    },
    valkyrie: {
      id: 'valkyrie',
      name: 'Valkyrie',
      cost: 1600,
      color: '#e056fd',
      hp: 130,
      speed: 285,
      dmgMult: 1.35,
      startWeapon: 'solarnova',
      desc: 'Elite-Prototyp mit Solar-Nova-Kern und +35% Basisschaden.'
    }
  },

  PERM_UPGRADES: [
    { id: 'might', name: 'Waffenkern', desc: '+8% Schaden pro Stufe', baseCost: 120, scale: 1.45, max: 10 },
    { id: 'armor', name: 'Nanohülle', desc: '+15 Max-HP pro Stufe', baseCost: 100, scale: 1.4, max: 10 },
    { id: 'thruster', name: 'Ionenantrieb', desc: '+5% Tempo pro Stufe', baseCost: 110, scale: 1.4, max: 8 },
    { id: 'magnet', name: 'Traktorstrahl', desc: '+18% Sammelradius pro Stufe', baseCost: 90, scale: 1.35, max: 8 },
    { id: 'greed', name: 'Bergungs-Modul', desc: '+10% Credits pro Stufe', baseCost: 150, scale: 1.5, max: 8 }
  ],

  WEAPONS: {
    pulse: {
      id: 'pulse', name: 'Puls-Kanone', maxLv: 5,
      desc: 'Feuert schnelle Energiebolzen auf das nächste Ziel.',
      evolvesTo: 'plasmastorm', evolvedName: 'Plasma-Sturm',
      evolvedDesc: 'EVOLUTION: Entfesselt einen unaufhörlichen Hagel aus zielsuchenden Plasmakugeln!'
    },
    railgun: {
      id: 'railgun', name: 'Railgun', maxLv: 5,
      desc: 'Durchschlägt mehrere Gegner in einer Linie.',
      evolvesTo: 'hyperrail', evolvedName: 'Hyper-Railgun',
      evolvedDesc: 'EVOLUTION: Hochenergie-Strahl mit enormer Breite und Krit-Explosionen!'
    },
    blades: {
      id: 'blades', name: 'Orbit-Klingen', maxLv: 5,
      desc: 'Rotierende Energieklingen umkreisen dein Schiff.',
      evolvesTo: 'bladevortex', evolvedName: 'Klingen-Vortex',
      evolvedDesc: 'EVOLUTION: Hochgeschwindigkeits-Klingensturm, der feindliche Schüsse abwehrt!'
    },
    solarnova: {
      id: 'solarnova', name: 'Solar-Nova', maxLv: 5,
      desc: 'Erzeugt periodische Hitzewellen im Umkreis.',
      evolvesTo: null, evolvedName: 'Solar-Nova',
      evolvedDesc: ''
    }
  },

  PASSIVES: [
    { id: 'atkSpeed', name: 'Überladungs-Spule', desc: '+15% Feuerrate' },
    { id: 'area', name: 'Fokus-Linse', desc: '+18% Waffenreichweite & Größe' },
    { id: 'regen', name: 'Nano-Reparatur', desc: '+1.5 HP Regeneration / Sek.' },
    { id: 'odCharge', name: 'Overdrive-Kondensator', desc: '+25% schnellere Overdrive-Aufladung' }
  ],

  PILOT_RANKS: [
    { lv: 1, title: 'Kadett' },
    { lv: 2, title: 'Pilot' },
    { lv: 4, title: 'Veteran' },
    { lv: 6, title: 'Geschwaderführer' },
    { lv: 9, title: 'Sternen-Ass' },
    { lv: 12, title: 'Overdrive-Kommandant' },
    { lv: 15, title: 'Legende' }
  ],

  ACHIEVEMENTS: [
    { id: 'kills_250', title: 'Kammerjäger', desc: 'Besiege insgesamt 250 Gegner', stat: 'totalKills', target: 250, reward: 250 },
    { id: 'kills_1500', title: 'Sektor-Säuberer', desc: 'Besiege insgesamt 1.500 Gegner', stat: 'totalKills', target: 1500, reward: 800 },
    { id: 'boss_5', title: 'Dreadnought-Jäger', desc: 'Besiege 5 Dreadnought-Bosse', stat: 'bossKills', target: 5, reward: 500 },
    { id: 'od_10', title: 'Überladen', desc: 'Zünde 10-mal das Overdrive-Ultimate', stat: 'odUses', target: 10, reward: 400 }
  ]
};
