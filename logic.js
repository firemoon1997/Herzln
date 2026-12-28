/**
 * ==========================================================================
 * HERZLN - CORE GAME LOGIC, PHASE CONFIG, PROFILES, STATS & AWARDS
 * ==========================================================================
 */
(function (root) {
  'use strict';

  const Herzln = root.Herzln = root.Herzln || {};

  // Central phase configuration (eliminates magic numbers 8, 10, 4 across the codebase)
  const PHASE_CONFIG = [
    {
      id: 'stiche',
      name: 'Stiche',
      short: 'Stiche',
      icon: '♣',
      unit: 'Stiche',
      pointKey: 'stiche',
      targetCount: { 3: 10, 4: 8 }
    },
    {
      id: 'herz',
      name: 'Herz',
      short: 'Herz',
      icon: '♥',
      unit: 'Herzen',
      pointKey: 'herz',
      targetCount: { 3: 8, 4: 8 }
    },
    {
      id: 'ober',
      name: 'Ober',
      short: 'Ober',
      icon: '♠',
      unit: 'Ober',
      pointKey: 'ober',
      targetCount: { 3: 4, 4: 4 }
    },
    {
      id: 'herzkoenig',
      name: 'Herz König',
      short: 'Herz K.',
      icon: '♔',
      unit: 'König',
      pointKey: 'herzkoenig',
      targetCount: { 3: 1, 4: 1 }
    },
    {
      id: 'unter',
      name: 'Unter ansetzen',
      short: 'Unter',
      icon: '★',
      unit: 'Plätze',
      pointKey: null,
      targetCount: { 3: 3, 4: 4 }
    }
  ];

  function normalizePlayerName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function isGenericPlayerName(name) {
    return /^spieler\s+\d+$/i.test(String(name || '').trim());
  }

  function generateProfileId() {
    return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function getProfileById(profiles, id) {
    if (!id || !Array.isArray(profiles)) return null;
    return profiles.find((p) => p.id === id) || null;
  }

  function ensureProfileByName(profiles, rawName, allowGeneric = false) {
    const cleanName = String(rawName || '').trim().replace(/\s+/g, ' ');
    if (!cleanName) return null;
    const norm = normalizePlayerName(cleanName);
    const existing = profiles.find((p) => normalizePlayerName(p.name) === norm);
    if (existing) return existing;
    if (!allowGeneric && isGenericPlayerName(cleanName)) {
      return { id: 'guest_' + norm.replace(/\s+/g, '_'), name: cleanName, isGuest: true };
    }
    const created = { id: generateProfileId(), name: cleanName };
    profiles.push(created);
    return created;
  }

  /**
   * Migrates legacy data without creating phantom profiles for transient guest_/dup_ IDs.
   */
  function migrateLegacyData(state, archive, profiles) {
    const { isTransientId } = Herzln.storage;
    if (!Array.isArray(state.setupProfileIds) || state.setupProfileIds.length < 4) {
      state.setupProfileIds = [null, null, null, null];
    }

    let archiveChanged = false;
    let profilesChanged = false;
    let stateChanged = false;

    // Clean any accidentally persisted transient profiles
    for (let i = profiles.length - 1; i >= 0; i--) {
      if (isTransientId(profiles[i].id)) {
        profiles.splice(i, 1);
        profilesChanged = true;
      }
    }

    archive.forEach((game) => {
      if (!Array.isArray(game.players)) return;
      game.players.forEach((p) => {
        if (!p.id) {
          const prof = ensureProfileByName(profiles, p.name, true);
          if (prof) {
            p.id = prof.id;
            archiveChanged = true;
            profilesChanged = true;
          }
        } else if (!isTransientId(p.id) && !getProfileById(profiles, p.id)) {
          profiles.push({ id: p.id, name: p.name });
          profilesChanged = true;
        }
      });
    });

    if (Array.isArray(state.players)) {
      state.players.forEach((p) => {
        if (!p.id && p.name) {
          const prof = ensureProfileByName(profiles, p.name, false);
          if (prof) {
            p.id = prof.id;
            stateChanged = true;
            if (!prof.isGuest) profilesChanged = true;
          }
        }
      });
    }

    return { archiveChanged, profilesChanged, stateChanged };
  }

  function getPointValues(state) {
    return state.pointValues || Herzln.storage.DEFAULT_POINT_VALUES;
  }

  function getPhaseTargetCount(phaseIdx, playerCount) {
    const cfg = PHASE_CONFIG[phaseIdx];
    if (!cfg) return playerCount;
    return cfg.targetCount[playerCount] ?? playerCount;
  }

  function getPotTotal(state, count = state.playerCount) {
    const pv = getPointValues(state);
    return PHASE_CONFIG.reduce((sum, cfg) => {
      if (!cfg.pointKey) return sum;
      return sum + (cfg.targetCount[count] * pv[cfg.pointKey]);
    }, 0);
  }

  function getCurrentPayouts(state) {
    return (state.payouts && state.payouts[state.playerCount]) ||
      Herzln.storage.DEFAULT_PAYOUTS[state.playerCount];
  }

  function getPhaseDescription(state, phaseIdx, count = state.playerCount) {
    const pv = getPointValues(state);
    const target = getPhaseTargetCount(phaseIdx, count);
    if (phaseIdx === 0) {
      return `Jeder Stich zählt ${pv.stiche} Pkt. (${target} Stiche = ${target * pv.stiche} Pkt.).`;
    }
    if (phaseIdx === 1) {
      return `Jede Herz-Karte zählt ${pv.herz} Pkt. (${target} Karten = ${target * pv.herz} Pkt.).`;
    }
    if (phaseIdx === 2) {
      return `Jeder Ober zählt ${pv.ober} Pkt. (${target} Ober = ${target * pv.ober} Pkt.).`;
    }
    if (phaseIdx === 3) {
      return `Wer den Herz König kassiert, zahlt ${pv.herzkoenig} Pkt.`;
    }
    const payouts = getCurrentPayouts(state);
    const sum = payouts.reduce((a, b) => a + b, 0);
    return `Spieler nach Platzierung antippen – insgesamt ${sum} Pkt. werden aufgeteilt.`;
  }

  function resetPhaseInputs(state) {
    state.inputCounts = Array(state.playerCount).fill(0);
    state.selectedKingIndex = null;
    state.unterOrder = [];
  }

  function startGame(state, profiles) {
    const count = state.playerCount;
    if (!Array.isArray(state.setupProfileIds)) state.setupProfileIds = [null, null, null, null];

    state.players = [];
    const usedIds = new Set();

    for (let i = 0; i < count; i++) {
      const rawName = (state.setupNames[i] || '').trim();
      const finalName = rawName || `Spieler ${i + 1}`;
      let prof = getProfileById(profiles, state.setupProfileIds[i]);

      if (!prof || normalizePlayerName(prof.name) !== normalizePlayerName(finalName)) {
        prof = ensureProfileByName(profiles, finalName, false);
      }

      let assignedId = prof ? prof.id : ('guest_' + i);
      const assignedName = prof ? prof.name : finalName;
      if (usedIds.has(assignedId)) {
        assignedId = 'dup_' + i + '_' + assignedId;
      }
      usedIds.add(assignedId);

      if (prof && !prof.isGuest && !assignedId.startsWith('dup_')) {
        state.setupProfileIds[i] = prof.id;
        state.setupNames[i] = prof.name;
      }

      state.players.push({
        id: assignedId,
        name: assignedName,
        score: 0
      });
    }

    state.screen = 'game';
    state.currentPlayerIndex = 0;
    state.phaseIndex = 0;
    state.roundNumber = 1;
    state.activeTab = 'play';
    state.history = [];
    state.archivedAtHistoryLen = null;
    resetPhaseInputs(state);
  }

  /**
   * Renames a player during an active game and re-links their profile ID
   * so archiving credits the new name instead of the old profile.
   */
  function renameActivePlayer(state, profiles, idx, rawName) {
    if (!state.players[idx]) return;
    const cleanName = String(rawName || '').trim().replace(/\s+/g, ' ');
    const finalName = cleanName || `Spieler ${idx + 1}`;
    state.players[idx].name = finalName;
    state.setupNames[idx] = rawName;

    const prof = ensureProfileByName(profiles, finalName, false);
    if (prof) {
      const usedByOther = state.players.some((p, i) => i !== idx && p.id === prof.id);
      state.players[idx].id = usedByOther ? `dup_${idx}_${prof.id}` : prof.id;
      if (!prof.isGuest && !usedByOther) {
        state.setupProfileIds[idx] = prof.id;
      }
    }
  }

  function advanceTurnWithoutPoints(state) {
    state.history.push({
      type: 'simple',
      roundNumber: state.roundNumber,
      phaseIndex: state.phaseIndex,
      prevPlayerIndex: state.currentPlayerIndex,
      deltas: Array(state.playerCount).fill(0)
    });

    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.playerCount;
    if (state.phaseIndex < 4) {
      state.phaseIndex += 1;
    } else {
      state.phaseIndex = 0;
      state.roundNumber += 1;
    }
    state.archivedAtHistoryLen = null;
    resetPhaseInputs(state);
  }

  function submitPhasePoints(state) {
    const pIdx = state.phaseIndex;
    const count = state.playerCount;
    const pv = getPointValues(state);
    const deltas = Array(count).fill(0);
    let countsSnapshot = null;

    if (pIdx === 0 || pIdx === 1 || pIdx === 2) {
      const target = getPhaseTargetCount(pIdx, count);
      const sum = state.inputCounts.reduce((a, b) => a + b, 0);
      if (sum !== target) return { ok: false };
      const pointKey = PHASE_CONFIG[pIdx].pointKey;
      const multiplier = pv[pointKey];
      countsSnapshot = [...state.inputCounts];
      for (let i = 0; i < count; i++) {
        deltas[i] = -(state.inputCounts[i] * multiplier);
      }
    } else if (pIdx === 3) {
      if (state.selectedKingIndex === null) return { ok: false };
      countsSnapshot = Array(count).fill(0);
      countsSnapshot[state.selectedKingIndex] = 1;
      deltas[state.selectedKingIndex] = -pv.herzkoenig;
    } else if (pIdx === 4) {
      if (state.unterOrder.length !== count) return { ok: false };
      const payouts = getCurrentPayouts(state);
      state.unterOrder.forEach((playerIdx, rankIdx) => {
        deltas[playerIdx] = payouts[rankIdx] || 0;
      });
    }

    for (let i = 0; i < count; i++) {
      state.players[i].score += deltas[i];
    }

    state.history.push({
      type: 'points',
      roundNumber: state.roundNumber,
      phaseIndex: state.phaseIndex,
      prevPlayerIndex: state.currentPlayerIndex,
      deltas: [...deltas],
      counts: countsSnapshot,
      unterOrder: pIdx === 4 ? [...state.unterOrder] : null
    });

    let completedCycle = null;
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % count;
    if (state.phaseIndex < 4) {
      state.phaseIndex += 1;
    } else {
      completedCycle = state.roundNumber;
      state.phaseIndex = 0;
      state.roundNumber += 1;
    }

    state.archivedAtHistoryLen = null;
    resetPhaseInputs(state);
    return { ok: true, completedCycle };
  }

  function undoLastPhase(state) {
    if (state.history.length === 0) return false;
    const last = state.history.pop();
    if (last.type === 'points' && last.deltas) {
      for (let i = 0; i < state.playerCount; i++) {
        state.players[i].score -= last.deltas[i];
      }
    }
    state.roundNumber = last.roundNumber;
    state.phaseIndex = last.phaseIndex;
    state.currentPlayerIndex = last.prevPlayerIndex;
    state.archivedAtHistoryLen = null;
    resetPhaseInputs(state);
    return true;
  }

  function isAlreadyArchived(state) {
    return state.archivedAtHistoryLen !== null &&
      state.archivedAtHistoryLen === state.history.length;
  }

  function archiveCurrentGame(state, archive, profiles, startRematch = false) {
    if (isAlreadyArchived(state) && !startRematch) {
      return { ok: false, reason: 'already_archived' };
    }

    const pointsPhases = state.history.filter((h) => h.type === 'points').length;
    const now = new Date();
    const dateStr = now.toLocaleDateString('de-AT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }) + ', ' + now.toLocaleTimeString('de-AT', {
      hour: '2-digit',
      minute: '2-digit'
    });

    if (!isAlreadyArchived(state)) {
      const entry = {
        id: Date.now(),
        date: dateStr,
        phases: pointsPhases || state.history.length,
        players: state.players.map((p) => {
          let pid = p.id;
          if (!pid) {
            const prof = ensureProfileByName(profiles, p.name, true);
            pid = prof ? prof.id : null;
          }
          return { id: pid, name: p.name, score: p.score };
        }),
        awards: computeEveningAwards(state)
      };

      archive.unshift(entry);
      state.archivedAtHistoryLen = state.history.length;
    }

    if (startRematch) {
      state.players.forEach((p) => { p.score = 0; });
      state.history = [];
      state.phaseIndex = 0;
      state.roundNumber = 1;
      state.currentPlayerIndex = 0;
      state.activeTab = 'play';
      state.archivedAtHistoryLen = null;
      resetPhaseInputs(state);
    } else {
      state.activeTab = 'archive';
    }

    return { ok: true, rematch: startRematch };
  }

  function computePlayerStats(state, playerIdx) {
    const pv = getPointValues(state);
    const stats = {
      sticheCount: 0,
      stichePts: 0,
      herzCount: 0,
      herzPts: 0,
      oberCount: 0,
      oberPts: 0,
      kingCount: 0,
      kingPts: 0,
      unterRanks: Array(state.playerCount).fill(0),
      unterPts: 0
    };

    state.history.forEach((entry) => {
      if (entry.type !== 'points' || !entry.deltas) return;
      const delta = entry.deltas[playerIdx] || 0;
      const hasCounts = Array.isArray(entry.counts);

      if (entry.phaseIndex === 0) {
        const c = hasCounts ? (entry.counts[playerIdx] || 0) : (pv.stiche > 0 ? Math.round(Math.abs(delta) / pv.stiche) : 0);
        stats.sticheCount += c;
        stats.stichePts += delta;
      } else if (entry.phaseIndex === 1) {
        const c = hasCounts ? (entry.counts[playerIdx] || 0) : (pv.herz > 0 ? Math.round(Math.abs(delta) / pv.herz) : 0);
        stats.herzCount += c;
        stats.herzPts += delta;
      } else if (entry.phaseIndex === 2) {
        const c = hasCounts ? (entry.counts[playerIdx] || 0) : (pv.ober > 0 ? Math.round(Math.abs(delta) / pv.ober) : 0);
        stats.oberCount += c;
        stats.oberPts += delta;
      } else if (entry.phaseIndex === 3) {
        const c = hasCounts ? (entry.counts[playerIdx] || 0) : (delta < 0 ? 1 : 0);
        stats.kingCount += c;
        stats.kingPts += delta;
      } else if (entry.phaseIndex === 4) {
        stats.unterPts += delta;
        if (Array.isArray(entry.unterOrder)) {
          const rankIdx = entry.unterOrder.indexOf(playerIdx);
          if (rankIdx !== -1 && rankIdx < stats.unterRanks.length) {
            stats.unterRanks[rankIdx] += 1;
          }
        }
      }
    });

    return stats;
  }

  function computeEveningAwards(state) {
    const pointsPhases = state.history.filter((h) => h.type === 'points');
    if (pointsPhases.length === 0) return [];

    const allStats = state.players.map((p, idx) => {
      const s = computePlayerStats(state, idx);
      return {
        name: p.name,
        ...s,
        minusTotal: Math.abs(s.stichePts + s.herzPts + s.oberPts + s.kingPts),
        unterFirsts: s.unterRanks[0] || 0
      };
    });

    const awards = [];

    function addMaxAward(emoji, title, field, unit) {
      const maxVal = Math.max(...allStats.map((s) => s[field]));
      if (maxVal <= 0) return;
      const winners = allStats.filter((s) => s[field] === maxVal).map((s) => s.name);
      awards.push({ emoji, title, winners: winners.join(' & '), value: `${maxVal} ${unit}` });
    }

    addMaxAward('👑', 'Herz-König-Magnet', 'kingCount', '× Herz König');
    addMaxAward('🃏', 'Ober-Sammler', 'oberCount', '× Ober');
    addMaxAward('❤️', 'Herz-Brecher', 'herzCount', '× Herz');
    addMaxAward('🎯', 'Stich-Maschine', 'sticheCount', '× Stiche');
    addMaxAward('🏆', 'Unter-Legende', 'unterFirsts', '× 1. Platz');

    const hasMinus = pointsPhases.some((h) => h.phaseIndex < 4);
    if (hasMinus) {
      const minMinus = Math.min(...allStats.map((s) => s.minusTotal));
      const lucky = allStats.filter((s) => s.minusTotal === minMinus).map((s) => s.name);
      awards.push({
        emoji: '🛡️',
        title: 'Glückspilz',
        winners: lucky.join(' & '),
        value: `nur −${minMinus} Minuspkt.`
      });
    }

    return awards;
  }

  function computeLeaderboard(archive, profiles) {
    const map = new Map();

    archive.forEach((game) => {
      if (!Array.isArray(game.players) || game.players.length === 0) return;
      const maxScore = Math.max(...game.players.map((p) => p.score));

      game.players.forEach((p) => {
        const key = p.id || ('legacy_' + normalizePlayerName(p.name));
        const prof = p.id ? getProfileById(profiles, p.id) : null;
        if (!map.has(key)) {
          map.set(key, {
            id: p.id || key,
            name: prof ? prof.name : p.name,
            games: 0,
            wins: 0,
            totalScore: 0
          });
        }
        const rec = map.get(key);
        if (prof) rec.name = prof.name;
        rec.games += 1;
        rec.totalScore += Number(p.score) || 0;
        if (p.score === maxScore) rec.wins += 1;
      });
    });

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        avgScore: r.games > 0 ? Math.round((r.totalScore / r.games) * 10) / 10 : 0
      }))
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.games - a.games;
      });
  }

  function renameProfile(state, archive, profiles, profileId, newRawName) {
    const cleanName = String(newRawName || '').trim().replace(/\s+/g, ' ');
    if (!cleanName) return { ok: false, error: 'Name darf nicht leer sein.' };

    const prof = getProfileById(profiles, profileId);
    if (!prof) return { ok: false, error: 'Profil nicht gefunden.' };

    const norm = normalizePlayerName(cleanName);
    const conflict = profiles.find((p) => p.id !== profileId && normalizePlayerName(p.name) === norm);
    if (conflict) {
      return { ok: false, error: `„${conflict.name}“ existiert bereits. Nutze „Zusammenführen“.` };
    }

    prof.name = cleanName;
    archive.forEach((game) => {
      (game.players || []).forEach((p) => {
        if (p.id === profileId) p.name = cleanName;
      });
    });
    (state.players || []).forEach((p) => {
      if (p.id === profileId) p.name = cleanName;
    });
    if (Array.isArray(state.setupProfileIds)) {
      state.setupProfileIds.forEach((id, idx) => {
        if (id === profileId) state.setupNames[idx] = cleanName;
      });
    }

    return { ok: true, name: cleanName };
  }

  function mergeProfiles(state, archive, profiles, fromId, toId) {
    if (!fromId || !toId || fromId === toId) {
      return { ok: false, error: 'Bitte zwei unterschiedliche Spieler wählen.' };
    }
    const fromProf = getProfileById(profiles, fromId);
    const toProf = getProfileById(profiles, toId);
    if (!fromProf || !toProf) return { ok: false, error: 'Profil nicht gefunden.' };

    const sameGame = archive.some((game) => {
      const ids = (game.players || []).map((p) => p.id);
      return ids.includes(fromId) && ids.includes(toId);
    });
    if (sameGame) {
      return { ok: false, error: 'Zusammenführen nicht möglich: Beide haben im selben Spiel gespielt.' };
    }

    archive.forEach((game) => {
      (game.players || []).forEach((p) => {
        if (p.id === fromId) {
          p.id = toId;
          p.name = toProf.name;
        }
      });
    });
    (state.players || []).forEach((p) => {
      if (p.id === fromId) {
        p.id = toId;
        p.name = toProf.name;
      }
    });
    if (Array.isArray(state.setupProfileIds)) {
      state.setupProfileIds.forEach((id, idx) => {
        if (id === fromId) {
          state.setupProfileIds[idx] = toId;
          state.setupNames[idx] = toProf.name;
        }
      });
    }

    const idx = profiles.findIndex((p) => p.id === fromId);
    if (idx !== -1) profiles.splice(idx, 1);

    return { ok: true, fromName: fromProf.name, toName: toProf.name };
  }

  function deleteProfile(state, archive, profiles, profileId) {
    const inArchive = archive.some((g) => (g.players || []).some((p) => p.id === profileId));
    if (inArchive) {
      return { ok: false, error: 'Spieler hat noch Archiv-Spiele – nutze „Zusammenführen“ oder lösche erst die Spiele.' };
    }
    const idx = profiles.findIndex((p) => p.id === profileId);
    if (idx !== -1) profiles.splice(idx, 1);
    if (Array.isArray(state.setupProfileIds)) {
      state.setupProfileIds = state.setupProfileIds.map((id) => (id === profileId ? null : id));
    }
    return { ok: true };
  }

  function formatSigned(num) {
    return num > 0 ? `+${num}` : `${num}`;
  }

  function buildShareText(playersList, phasesCount, awardsList, dateStr = null) {
    const ranked = [...playersList].sort((a, b) => b.score - a.score);
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    const lines = [
      `♥️ Herzln – Ergebnis${dateStr ? ` (${dateStr})` : ''}`,
      `🃏 ${phasesCount} ${phasesCount === 1 ? 'Phase' : 'Phasen'} gespielt`,
      ''
    ];

    ranked.forEach((p, idx) => {
      lines.push(`${medals[idx] || `${idx + 1}.`} ${p.name}: ${formatSigned(p.score)} Pkt.`);
    });

    if (awardsList && awardsList.length > 0) {
      lines.push('', '🏅 Tisch-Awards:');
      awardsList.forEach((a) => {
        lines.push(`${a.emoji} ${a.title}: ${a.winners} (${a.value})`);
      });
    }

    return lines.join('\n');
  }

  Herzln.logic = {
    PHASE_CONFIG,
    normalizePlayerName,
    isGenericPlayerName,
    generateProfileId,
    getProfileById,
    ensureProfileByName,
    migrateLegacyData,
    getPointValues,
    getPhaseTargetCount,
    getPotTotal,
    getCurrentPayouts,
    getPhaseDescription,
    resetPhaseInputs,
    startGame,
    renameActivePlayer,
    advanceTurnWithoutPoints,
    submitPhasePoints,
    undoLastPhase,
    isAlreadyArchived,
    archiveCurrentGame,
    computePlayerStats,
    computeEveningAwards,
    computeLeaderboard,
    renameProfile,
    mergeProfiles,
    deleteProfile,
    formatSigned,
    buildShareText
  };
})(typeof window !== 'undefined' ? window : globalThis);
