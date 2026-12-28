/**
 * ==========================================================================
 * HERZLN - STORAGE, STATE VALIDATION, PROFILES & BACKUP (EXPORT / IMPORT)
 * ==========================================================================
 */
(function (root) {
  'use strict';

  const Herzln = root.Herzln = root.Herzln || {};

  const STORAGE_KEY = 'herzln_app_state_v1';
  const ARCHIVE_KEY = 'herzln_archive_v1';
  const PROFILES_KEY = 'herzln_profiles_v1';
  const THEME_KEY = 'herzln_theme_v1';

  const DEFAULT_PAYOUTS = {
    4: [15, 10, 5, 2], // Total = 32
    3: [20, 10, 4]     // Total = 34
  };

  const DEFAULT_POINT_VALUES = {
    stiche: 1,
    herz: 1,
    ober: 2,
    herzkoenig: 8
  };

  function createDefaultState() {
    return {
      screen: 'setup', // 'setup' | 'game' | 'archive'
      playerCount: 4,
      setupNames: ['Spieler 1', 'Spieler 2', 'Spieler 3', 'Spieler 4'],
      setupProfileIds: [null, null, null, null],
      pointsMode: true,
      pointValues: { ...DEFAULT_POINT_VALUES },
      payouts: {
        4: [...DEFAULT_PAYOUTS[4]],
        3: [...DEFAULT_PAYOUTS[3]]
      },

      // Active game state
      players: [],             // [{ id: string, name: string, score: number }]
      currentPlayerIndex: 0,   // Current dealer index
      phaseIndex: 0,           // 0..4
      roundNumber: 1,          // Full cycle number
      activeTab: 'play',       // 'play' | 'scores' | 'archive'
      sidePanelTab: 'awards',  // 'awards' | 'history'
      history: [],             // Phase history for undo, stats & log
      archivedAtHistoryLen: null, // Guards against archiving the exact same game twice

      // Temporary input for current phase
      inputCounts: [0, 0, 0, 0],
      selectedKingIndex: null,
      unterOrder: []
    };
  }

  function toFiniteInt(val, fallback, min = 0) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const rounded = Math.round(n);
    return rounded < min ? fallback : rounded;
  }

  /**
   * Validates and sanitizes raw state loaded from localStorage or JSON backup.
   * Prevents blank screens from corrupted or manually edited storage.
   */
  function sanitizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    const count = raw.playerCount === 3 ? 3 : 4;
    base.playerCount = count;
    base.pointsMode = typeof raw.pointsMode === 'boolean' ? raw.pointsMode : true;

    // Setup names & profile IDs
    if (Array.isArray(raw.setupNames)) {
      for (let i = 0; i < 4; i++) {
        base.setupNames[i] = typeof raw.setupNames[i] === 'string'
          ? raw.setupNames[i].slice(0, 18)
          : `Spieler ${i + 1}`;
      }
    }
    if (Array.isArray(raw.setupProfileIds)) {
      for (let i = 0; i < 4; i++) {
        base.setupProfileIds[i] = typeof raw.setupProfileIds[i] === 'string'
          ? raw.setupProfileIds[i]
          : null;
      }
    }

    // Point values
    if (raw.pointValues && typeof raw.pointValues === 'object') {
      base.pointValues = {
        stiche: toFiniteInt(raw.pointValues.stiche, DEFAULT_POINT_VALUES.stiche, 0),
        herz: toFiniteInt(raw.pointValues.herz, DEFAULT_POINT_VALUES.herz, 0),
        ober: toFiniteInt(raw.pointValues.ober, DEFAULT_POINT_VALUES.ober, 0),
        herzkoenig: toFiniteInt(raw.pointValues.herzkoenig, DEFAULT_POINT_VALUES.herzkoenig, 0)
      };
    }

    // Payouts
    if (raw.payouts && typeof raw.payouts === 'object') {
      [3, 4].forEach((c) => {
        if (Array.isArray(raw.payouts[c]) && raw.payouts[c].length === c) {
          base.payouts[c] = raw.payouts[c].map((v, idx) => toFiniteInt(v, DEFAULT_PAYOUTS[c][idx], 0));
        }
      });
    }

    // Players
    if (Array.isArray(raw.players) && raw.players.length === count) {
      const validPlayers = raw.players.every((p) => p && typeof p === 'object' && typeof p.name === 'string');
      if (validPlayers) {
        base.players = raw.players.map((p, i) => ({
          id: typeof p.id === 'string' ? p.id : null,
          name: p.name.trim().slice(0, 18) || `Spieler ${i + 1}`,
          score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0
        }));
      }
    }

    // Screen & navigation
    const validScreens = ['setup', 'game', 'archive'];
    base.screen = validScreens.includes(raw.screen) ? raw.screen : 'setup';
    if (base.screen === 'game' && base.players.length !== count) {
      base.screen = 'setup';
    }

    const validTabs = ['play', 'scores', 'archive'];
    base.activeTab = validTabs.includes(raw.activeTab) ? raw.activeTab : 'play';
    base.sidePanelTab = raw.sidePanelTab === 'history' ? 'history' : 'awards';

    base.currentPlayerIndex = toFiniteInt(raw.currentPlayerIndex, 0, 0) % count;
    base.phaseIndex = Math.min(4, toFiniteInt(raw.phaseIndex, 0, 0));
    base.roundNumber = toFiniteInt(raw.roundNumber, 1, 1);

    // History
    if (Array.isArray(raw.history)) {
      base.history = raw.history.filter((h) => h && typeof h === 'object' && Number.isInteger(h.phaseIndex));
    }

    base.archivedAtHistoryLen = Number.isInteger(raw.archivedAtHistoryLen)
      ? raw.archivedAtHistoryLen
      : null;

    // Temporary phase inputs
    if (Array.isArray(raw.inputCounts) && raw.inputCounts.length === count) {
      base.inputCounts = raw.inputCounts.map((v) => toFiniteInt(v, 0, 0));
    } else {
      base.inputCounts = Array(count).fill(0);
    }

    if (Number.isInteger(raw.selectedKingIndex) && raw.selectedKingIndex >= 0 && raw.selectedKingIndex < count) {
      base.selectedKingIndex = raw.selectedKingIndex;
    }

    if (Array.isArray(raw.unterOrder)) {
      base.unterOrder = raw.unterOrder.filter((idx, pos, arr) =>
        Number.isInteger(idx) && idx >= 0 && idx < count && arr.indexOf(idx) === pos
      );
    }

    return base;
  }

  function sanitizeArchive(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((g) => g && typeof g === 'object' && Array.isArray(g.players) && g.players.length > 0)
      .map((g) => ({
        id: Number.isFinite(Number(g.id)) ? Number(g.id) : Date.now() + Math.floor(Math.random() * 1000),
        date: typeof g.date === 'string' ? g.date : '',
        phases: toFiniteInt(g.phases ?? g.rounds, 0, 0),
        players: g.players
          .filter((p) => p && typeof p === 'object' && typeof p.name === 'string')
          .map((p) => ({
            id: typeof p.id === 'string' ? p.id : null,
            name: p.name.trim().slice(0, 18) || 'Spieler',
            score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0
          })),
        awards: Array.isArray(g.awards) ? g.awards : []
      }));
  }

  function sanitizeProfiles(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const result = [];
    raw.forEach((p) => {
      if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.name !== 'string') return;
      if (isTransientId(p.id) || seen.has(p.id)) return;
      const cleanName = p.name.trim().replace(/\s+/g, ' ').slice(0, 18);
      if (!cleanName) return;
      seen.add(p.id);
      result.push({ id: p.id, name: cleanName });
    });
    return result;
  }

  function isTransientId(id) {
    if (typeof id !== 'string') return true;
    return id.startsWith('guest_') || id.startsWith('dup_');
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (e) {
      return createDefaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function loadArchive() {
    try {
      const raw = localStorage.getItem(ARCHIVE_KEY);
      if (!raw) return [];
      return sanitizeArchive(JSON.parse(raw));
    } catch (e) {
      return [];
    }
  }

  function saveArchive(archive) {
    try {
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify(archive));
    } catch (e) {}
  }

  function loadProfiles() {
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      if (!raw) return [];
      return sanitizeProfiles(JSON.parse(raw));
    } catch (e) {
      return [];
    }
  }

  function saveProfiles(profiles) {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    } catch (e) {}
  }

  function loadTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (e) {}
    return 'light';
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
  }

  function buildBackupPayload(state, archive, profiles, theme) {
    return {
      app: 'Herzln',
      version: 1,
      exportedAt: new Date().toISOString(),
      state,
      archive,
      profiles,
      theme
    };
  }

  function parseBackupPayload(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid JSON structure');
    }
    if (parsed.app !== 'Herzln' && !parsed.state && !parsed.archive) {
      throw new Error('Not a Herzln backup file');
    }
    return {
      state: sanitizeState(parsed.state),
      archive: sanitizeArchive(parsed.archive),
      profiles: sanitizeProfiles(parsed.profiles),
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : null
    };
  }

  Herzln.storage = {
    STORAGE_KEY,
    ARCHIVE_KEY,
    PROFILES_KEY,
    THEME_KEY,
    DEFAULT_PAYOUTS,
    DEFAULT_POINT_VALUES,
    createDefaultState,
    sanitizeState,
    sanitizeArchive,
    sanitizeProfiles,
    isTransientId,
    loadState,
    saveState,
    loadArchive,
    saveArchive,
    loadProfiles,
    saveProfiles,
    loadTheme,
    saveTheme,
    buildBackupPayload,
    parseBackupPayload
  };
})(typeof window !== 'undefined' ? window : globalThis);
