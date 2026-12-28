/**
 * ==========================================================================
 * HERZLN - UI RENDERING & MODALS (GERMAN UI, ENGLISH CODE & COMMENTS)
 * ==========================================================================
 */
(function (root) {
  'use strict';

  const Herzln = root.Herzln = root.Herzln || {};

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function scoreClass(num) {
    if (num > 0) return 'score-pos';
    if (num < 0) return 'score-neg';
    return 'score-zero';
  }

  // ==========================================================================
  // SHARED RENDER HELPERS (DEDUPLICATED SCOREBOARD, AWARDS & HISTORY)
  // ==========================================================================
  function renderStandingsCard(state) {
    const { formatSigned, isAlreadyArchived } = Herzln.logic;
    const ranked = state.players
      .map((p, idx) => ({ ...p, idx }))
      .sort((a, b) => b.score - a.score);
    const alreadyArchived = isAlreadyArchived(state);

    return `
      <section class="card stack">
        <div class="row-between">
          <span class="section-label" style="margin-bottom: 0;">Aktueller Stand</span>
          <span class="text-xs text-muted">Antippen für Statistik</span>
        </div>
        <div class="stack-sm">
          ${ranked.map((p, rankIdx) => `
            <button type="button" data-player-stats="${p.idx}" class="score-row ${rankIdx === 0 && p.score > 0 ? 'leader' : ''}">
              <div class="fw-bold">${rankIdx + 1}. ${escapeHtml(p.name)}</div>
              <div class="score-row-right">
                <span class="fw-extra ${scoreClass(p.score)}">${formatSigned(p.score)} Pkt.</span>
                <span class="stat-hint-icon">📊</span>
              </div>
            </button>
          `).join('')}
        </div>
        <div class="grid-2">
          <button type="button" id="btn-share-current" class="btn-secondary">📤 Teilen</button>
          <button type="button" id="btn-archive-current" class="btn-emerald">
            ${alreadyArchived ? '✓ Archiviert' : '🏆 Abschließen'}
          </button>
        </div>
      </section>
    `;
  }

  function renderAwardsGrid(awards) {
    return `
      <div class="awards-grid">
        ${awards.map((a) => `
          <div class="award-card">
            <div class="award-top"><span>${a.emoji}</span><span>${escapeHtml(a.title)}</span></div>
            <div class="award-winner">${escapeHtml(a.winners)}</div>
            <div class="award-val">${escapeHtml(a.value)}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderHistoryItems(state, historyItems) {
    const { PHASE_CONFIG, formatSigned } = Herzln.logic;
    if (historyItems.length === 0) {
      return '<p class="text-sm text-muted" style="margin: 4px 0 0;">Noch keine Phasen gespielt.</p>';
    }
    return `
      <div class="history-list">
        ${historyItems.map((entry) => {
          const ph = PHASE_CONFIG[entry.phaseIndex] || { icon: '🃏', name: 'Phase' };
          return `
            <div class="history-item">
              <div class="history-top">
                <span class="fw-bold">Durchgang ${entry.roundNumber} · ${ph.icon} ${ph.name}</span>
              </div>
              <div class="chip-wrap">
                ${state.players.map((p, i) => {
                  const d = (entry.deltas && entry.deltas[i]) || 0;
                  if (d === 0) return '';
                  return `<button type="button" data-player-stats="${i}" class="delta-chip ${d > 0 ? 'pos' : 'neg'}">${escapeHtml(p.name)} ${formatSigned(d)}</button>`;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderDesktopSidePanel(state) {
    const { computeEveningAwards } = Herzln.logic;
    const awards = computeEveningAwards(state);
    const historyItems = [...state.history].reverse();
    const activeSubTab = (state.sidePanelTab === 'awards' && awards.length > 0) ? 'awards' : 'history';

    return `
      ${renderStandingsCard(state)}
      <section class="card side-panel-fill">
        <div class="side-subtabs">
          <button type="button" data-side-tab="history" class="side-subtab-btn ${activeSubTab === 'history' ? 'active' : ''}">📜 Verlauf (${historyItems.length})</button>
          <button type="button" data-side-tab="awards" class="side-subtab-btn ${activeSubTab === 'awards' ? 'active' : ''}" ${awards.length === 0 ? 'disabled' : ''}>🏅 Tisch-Awards (${awards.length})</button>
        </div>
        <div class="side-panel-scroll">
          ${activeSubTab === 'awards' ? renderAwardsGrid(awards) : renderHistoryItems(state, historyItems)}
        </div>
      </section>
    `;
  }

  function renderScoresTab(state) {
    const { computeEveningAwards } = Herzln.logic;
    const awards = computeEveningAwards(state);
    const historyItems = [...state.history].reverse();

    return `
      <div class="scores-mobile-wrap">
        ${renderStandingsCard(state)}
        ${awards.length > 0 ? `
          <section class="card stack-sm">
            <span class="section-label" style="margin-bottom: 0;">Tisch-Awards</span>
            ${renderAwardsGrid(awards)}
          </section>
        ` : ''}
        <section class="card stack-sm history-card-flex">
          <span class="section-label" style="margin-bottom: 0;">Phasenverlauf (${historyItems.length})</span>
          ${renderHistoryItems(state, historyItems)}
        </section>
      </div>
    `;
  }

  // ==========================================================================
  // SCREENS: SETUP, GAME, ARCHIVE
  // ==========================================================================
  function renderSetup(ctx) {
    const { state, archive, profiles, theme, wakeLockEnabled, canInstall } = ctx;
    const { getPotTotal } = Herzln.logic;
    const count = state.playerCount;
    const pot = getPotTotal(state, count);

    let nameInputsHtml = '';
    for (let i = 0; i < count; i++) {
      nameInputsHtml += `
        <div class="input-group">
          <label class="input-label">Spieler ${i + 1}</label>
          <input
            type="text"
            class="text-input"
            data-setup-name="${i}"
            value="${escapeHtml(state.setupNames[i] || '')}"
            placeholder="Spieler ${i + 1}"
            maxlength="18"
          />
        </div>
      `;
    }

    return `
      <div class="setup-hero">
        <div class="setup-top-tools">
          <button type="button" id="btn-rules" class="icon-btn" title="Spielanleitung & Regeln">📖</button>
          <button type="button" id="btn-wakelock" class="icon-btn ${wakeLockEnabled ? 'active-toggle' : ''}" title="Bildschirm wach halten" aria-pressed="${wakeLockEnabled}">
            ${wakeLockEnabled ? '👁️' : '💤'}
          </button>
          <button type="button" id="btn-theme" class="icon-btn" title="Dark Mode umschalten">
            ${theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
        <div class="brand-icon">♥</div>
        <h1>Herzln</h1>
        <p>Dein Begleiter fürs österreichische Herzln</p>
        <div class="suit-row">♥ ♦ ♠ ♣</div>
      </div>

      <div class="setup-body">
        <div class="card stack">
          <div>
            <span class="section-label">Spieleranzahl</span>
            <div class="grid-2">
              <button type="button" data-set-count="3" class="choice-btn ${count === 3 ? 'active' : ''}">3 Spieler</button>
              <button type="button" data-set-count="4" class="choice-btn ${count === 4 ? 'active' : ''}">4 Spieler</button>
            </div>
          </div>

          ${profiles.length > 0 ? `
            <div>
              <span class="section-label">Bekannte Spieler (antippen)</span>
              <div class="profile-chips-wrap">
                ${profiles.map((prof) => {
                  const isSelected = (state.setupProfileIds || []).slice(0, count).includes(prof.id);
                  return `
                    <button type="button" data-quick-profile="${escapeHtml(prof.id)}" class="profile-chip ${isSelected ? 'selected' : ''}">
                      <span>${isSelected ? '✓' : '+'}</span>
                      <span>${escapeHtml(prof.name)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div>
            <span class="section-label">Spielernamen (im Uhrzeigersinn)</span>
            <div class="grid-2">${nameInputsHtml}</div>
          </div>

          <div class="toggle-box">
            <div class="toggle-row">
              <div>
                <div class="toggle-title">Punkte-Modus aktivieren</div>
                <div class="toggle-desc">
                  ${state.pointsMode
                    ? `Zählt Stiche, Herz, Ober, Herz König & Unter (Topf: ${pot} Pkt.)`
                    : 'Zeigt nur an, wer Geber ist und welche Phase läuft'}
                </div>
              </div>
              <button type="button" id="toggle-points-setup" role="switch" aria-checked="${state.pointsMode}" class="switch ${state.pointsMode ? 'on' : ''}" aria-label="Punkte-Modus umschalten">
                <span class="switch-knob"></span>
              </button>
            </div>
          </div>

          <button type="button" id="start-game-btn" class="btn-primary">Spiel starten</button>

          <div class="grid-2">
            <button type="button" id="btn-open-archive-setup" class="btn-secondary">🏆 Archiv (${archive.length})</button>
            <button type="button" id="btn-open-rules-setup" class="btn-secondary">📖 Anleitung</button>
          </div>

          ${canInstall ? `
            <button type="button" id="btn-install-app" class="btn-emerald">📲 App installieren</button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderSimplePhaseCard(state, phase) {
    const { getPhaseDescription } = Herzln.logic;
    const desc = getPhaseDescription(state, state.phaseIndex, state.playerCount);
    return `
      <section class="card">
        <div class="simple-phase-center">
          <div class="simple-phase-icon ${phase.id === 'herz' || phase.id === 'herzkoenig' ? 'text-heart' : ''}">${phase.icon}</div>
          <span class="section-label">Phase ${state.phaseIndex + 1} von 5</span>
          <h2 style="margin: 2px 0 8px; font-size: 24px; font-weight: 800;">${phase.name}</h2>
          <p class="phase-desc" style="max-width: 280px; margin: 0 auto;">${desc}</p>
        </div>
        <button type="button" id="btn-next-simple" class="btn-emerald">Nächste Phase / Weiter →</button>
      </section>
    `;
  }

  function renderPointsPhaseCard(state, phase) {
    const {
      PHASE_CONFIG,
      getPointValues,
      getPhaseDescription,
      getPhaseTargetCount,
      getCurrentPayouts
    } = Herzln.logic;

    const pIdx = state.phaseIndex;
    const count = state.playerCount;
    const pv = getPointValues(state);
    const desc = getPhaseDescription(state, pIdx, count);

    let bodyHtml = '';
    let isValid = false;
    let statusBadge = '';

    if (pIdx === 0 || pIdx === 1 || pIdx === 2) {
      const target = getPhaseTargetCount(pIdx, count);
      const currentSum = state.inputCounts.reduce((a, b) => a + b, 0);
      const remaining = target - currentSum;
      isValid = remaining === 0;

      const cfg = PHASE_CONFIG[pIdx];
      const multiplier = pv[cfg.pointKey];
      statusBadge = isValid
        ? '<span class="status-pill ok">Komplett ✓</span>'
        : `<span class="status-pill pending">Noch ${remaining} ${cfg.unit}</span>`;

      bodyHtml = '<div class="counter-list">' + state.players.map((p, idx) => {
        const val = state.inputCounts[idx] || 0;
        const pts = val * multiplier;
        return `
          <div class="counter-row no-select">
            <div>
              <div class="counter-name">${escapeHtml(p.name)}</div>
              <div class="counter-pts ${pts > 0 ? 'neg' : ''}">${pts > 0 ? `−${pts} Punkte` : '0 Punkte'}</div>
            </div>
            <div class="counter-controls">
              <button type="button" class="step-btn" data-count-dec="${idx}" aria-label="${escapeHtml(p.name)} minus" ${val <= 0 ? 'disabled' : ''}>−</button>
              <span class="step-val">${val}</span>
              <button type="button" class="step-btn" data-count-inc="${idx}" aria-label="${escapeHtml(p.name)} plus" ${remaining <= 0 ? 'disabled' : ''}>+</button>
            </div>
          </div>
        `;
      }).join('') + '</div>';
    } else if (pIdx === 3) {
      isValid = state.selectedKingIndex !== null;
      statusBadge = isValid
        ? '<span class="status-pill ok">Gewählt ✓</span>'
        : '<span class="status-pill heart">1 Spieler wählen</span>';

      bodyHtml = '<div class="king-grid">' + state.players.map((p, idx) => {
        const selected = state.selectedKingIndex === idx;
        return `
          <button type="button" data-select-king="${idx}" class="king-btn ${selected ? 'selected' : ''}">
            <div>
              <div class="king-btn-name">${escapeHtml(p.name)}</div>
              <div class="king-btn-sub">${selected ? `Zahlt −${pv.herzkoenig} Pkt.` : 'Antippen'}</div>
            </div>
            <span style="font-size: 22px; opacity: ${selected ? 1 : 0.3};" class="text-heart">♥</span>
          </button>
        `;
      }).join('') + '</div>';
    } else if (pIdx === 4) {
      const payouts = getCurrentPayouts(state);
      isValid = state.unterOrder.length === count;
      statusBadge = isValid
        ? '<span class="status-pill ok">Alle platziert ✓</span>'
        : `<span class="status-pill pending">Tippe ${state.unterOrder.length + 1}. Platz</span>`;

      bodyHtml = '<div class="unter-list">' + state.players.map((p, idx) => {
        const rankIdx = state.unterOrder.indexOf(idx);
        const isPlaced = rankIdx !== -1;
        const reward = isPlaced ? payouts[rankIdx] : null;
        return `
          <button type="button" data-toggle-unter="${idx}" class="unter-btn ${isPlaced ? 'placed' : ''}">
            <div class="unter-left">
              <div class="rank-badge">${isPlaced ? `${rankIdx + 1}.` : '?'}</div>
              <div class="unter-info">
                <div class="counter-name">${escapeHtml(p.name)}</div>
                <div class="text-xs text-muted">${isPlaced ? `${rankIdx + 1}. Platz` : 'Noch nicht platziert'}</div>
              </div>
            </div>
            ${isPlaced ? `<span class="fw-extra text-green" style="flex-shrink: 0;">+${reward} Pkt.</span>` : ''}
          </button>
        `;
      }).join('') + '</div>' + (state.unterOrder.length > 0 ? `
        <div class="unter-reset-row">
          <button type="button" id="btn-reset-unter" class="link-btn">Auswahl zurücksetzen</button>
        </div>
      ` : '');
    }

    return `
      <section class="card">
        <div class="phase-top">
          <div>
            <span class="section-label" style="margin-bottom: 2px;">Phase ${pIdx + 1} von 5</span>
            <h2 class="phase-title">
              <span class="${pIdx === 1 || pIdx === 3 ? 'text-heart' : ''}">${phase.icon}</span>
              ${phase.name}
            </h2>
            <p class="phase-desc">${desc}</p>
          </div>
          ${statusBadge}
        </div>
        ${bodyHtml}
        <button type="button" id="btn-submit-phase" class="btn-emerald" ${isValid ? '' : 'disabled'}>
          ${pIdx === 4 ? 'Topf aufteilen & Durchgang beenden' : 'Punkte speichern & weiter →'}
        </button>
      </section>
    `;
  }

  function renderGame(ctx) {
    const { state, archive, profiles, theme, wakeLockEnabled, isWide } = ctx;
    const { PHASE_CONFIG, getPotTotal, formatSigned } = Herzln.logic;

    const phase = PHASE_CONFIG[state.phaseIndex];
    const activePlayer = state.players[state.currentPlayerIndex] || state.players[0];
    const pot = getPotTotal(state);
    const canSelectDealer = state.history.length === 0;

    const headerHtml = `
      <header class="top-header">
        <div class="header-row">
          <div class="brand">
            <div class="brand-icon">♥</div>
            <div>
              <h1 class="brand-title">Herzln</h1>
              <div class="brand-sub">Durchgang ${state.roundNumber} · ${phase.name}</div>
            </div>
          </div>
          <div class="header-actions">
            <button type="button" id="btn-new-game-header" class="icon-btn" title="Neues Spiel starten">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
            </button>
            <button type="button" id="btn-wakelock" class="icon-btn ${wakeLockEnabled ? 'active-toggle' : ''}" title="Bildschirm wach halten" aria-pressed="${wakeLockEnabled}">
              ${wakeLockEnabled ? '👁️' : '💤'}
            </button>
            <button type="button" id="btn-theme" class="icon-btn" title="Dark Mode umschalten">
              ${theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <button type="button" id="btn-undo" class="icon-btn" title="Rückgängig" ${state.history.length === 0 ? 'disabled' : ''}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>
            </button>
            <button type="button" id="btn-settings" class="icon-btn" title="Einstellungen">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
          </div>
        </div>
      </header>
    `;

    const effectiveTab = (isWide && state.pointsMode && state.activeTab === 'scores')
      ? 'play'
      : state.activeTab;

    const tabsHtml = state.pointsMode ? `
      <div class="tabs tabs-3">
        <button type="button" data-tab="play" class="tab-btn ${effectiveTab === 'play' ? 'active' : ''}">Phase</button>
        <button type="button" data-tab="scores" class="tab-btn tab-scores-mobile-only ${effectiveTab === 'scores' ? 'active' : ''}">Punkte & Verlauf</button>
        <button type="button" data-tab="archive" class="tab-btn ${effectiveTab === 'archive' ? 'active' : ''}">🏆 Archiv</button>
      </div>
    ` : `
      <div class="tabs">
        <button type="button" data-tab="play" class="tab-btn ${effectiveTab === 'play' ? 'active' : ''}">Aktuelle Phase</button>
        <button type="button" data-tab="archive" class="tab-btn ${effectiveTab === 'archive' ? 'active' : ''}">🏆 Archiv</button>
      </div>
    `;

    if (effectiveTab === 'archive') {
      return `${headerHtml}<main class="main-content">${tabsHtml}${renderArchiveContent(archive, profiles, false)}</main>`;
    }

    if (state.pointsMode && effectiveTab === 'scores') {
      return `${headerHtml}<main class="main-content">${tabsHtml}${renderScoresTab(state)}</main>`;
    }

    const chipsHtml = state.players.map((p, idx) => {
      const isCurrent = idx === state.currentPlayerIndex;
      const innerHtml = `
        ${isCurrent ? '<span class="dran-pill">🃏 Geber</span>' : ''}
        <span class="player-chip-name">${escapeHtml(p.name)}</span>
        ${state.pointsMode ? `<span class="player-chip-score ${scoreClass(p.score)}">${formatSigned(p.score)}</span>` : ''}
      `;
      if (canSelectDealer) {
        return `<button type="button" data-select-active="${idx}" class="player-chip ${isCurrent ? 'active' : ''}">${innerHtml}</button>`;
      }
      return `<div class="player-chip locked ${isCurrent ? 'active' : ''}">${innerHtml}</div>`;
    }).join('');

    const turnCardHtml = `
      <section class="card">
        <div class="turn-header">
          <div>
            <span class="section-label" style="margin-bottom: 2px;">🃏 Geber</span>
            <div class="turn-name">${escapeHtml(activePlayer.name)}</div>
          </div>
          ${state.pointsMode ? `
            <div class="pot-badge">
              <div class="pot-badge-label">Topf</div>
              <div class="pot-badge-val">${pot} Pkt.</div>
            </div>
          ` : ''}
        </div>
        <div class="${state.playerCount === 4 ? 'grid-4' : 'grid-3'}">${chipsHtml}</div>
        <div class="hint-text">
          ${canSelectDealer
            ? 'Start-Geber antippen – wechselt danach automatisch im Kreis'
            : '🔒 Geber wechselt automatisch im Kreis'}
        </div>
      </section>
    `;

    const stepperHtml = `
      <div class="phase-stepper">
        ${PHASE_CONFIG.map((ph, idx) => {
          const cls = idx === state.phaseIndex ? 'active' : idx < state.phaseIndex ? 'done' : '';
          return `
            <div class="phase-step ${cls}">
              <div class="phase-step-icon">${ph.icon}</div>
              <div class="phase-step-label">${ph.short}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const phaseCardHtml = state.pointsMode
      ? renderPointsPhaseCard(state, phase)
      : renderSimplePhaseCard(state, phase);

    if (state.pointsMode) {
      return `
        ${headerHtml}
        <main class="main-content">
          ${tabsHtml}
          <div class="game-grid">
            <div class="game-main-col">
              ${turnCardHtml}
              ${stepperHtml}
              ${phaseCardHtml}
            </div>
            <aside class="desktop-side-panel">
              ${renderDesktopSidePanel(state)}
            </aside>
          </div>
        </main>
      `;
    }

    return `
      ${headerHtml}
      <main class="main-content">
        ${tabsHtml}
        ${turnCardHtml}
        ${stepperHtml}
        ${phaseCardHtml}
      </main>
    `;
  }

  function renderArchiveContent(archive, profiles, showBackBtn = false) {
    const { computeLeaderboard, formatSigned } = Herzln.logic;
    const leaderboard = computeLeaderboard(archive, profiles);
    const medals = ['🥇', '🥈', '🥉'];

    const leaderboardHtml = `
      <section class="card stack">
        <div class="row-between">
          <span class="section-label" style="margin-bottom: 0;">🏅 Ewige Bestenliste</span>
          ${profiles.length > 0 ? '<button type="button" id="btn-manage-profiles" class="btn-pill-sm">👥 Spieler verwalten</button>' : ''}
        </div>
        ${leaderboard.length === 0
          ? '<p class="text-sm text-muted" style="margin: 0;">Schließe ein Spiel ab, um die Ewige Bestenliste zu starten.</p>'
          : `<div class="archive-scroll-list">
              ${leaderboard.map((entry, idx) => `
                <div class="leaderboard-row ${idx === 0 && entry.totalScore > 0 ? 'top1' : ''}">
                  <div class="leaderboard-left">
                    <span class="leaderboard-rank">${medals[idx] || `${idx + 1}.`}</span>
                    <div style="min-width: 0;">
                      <div class="fw-extra text-sm" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(entry.name)}</div>
                      <div class="leaderboard-meta">${entry.games} ${entry.games === 1 ? 'Spiel' : 'Spiele'} · ${entry.wins} ${entry.wins === 1 ? 'Sieg' : 'Siege'} · Ø ${formatSigned(entry.avgScore)}</div>
                    </div>
                  </div>
                  <span class="fw-extra ${scoreClass(entry.totalScore)}" style="flex-shrink: 0;">${formatSigned(entry.totalScore)} Pkt.</span>
                </div>
              `).join('')}
            </div>`
        }
        <div class="grid-2" style="margin-top: auto;">
          <button type="button" id="btn-export-backup" class="btn-secondary">💾 Backup sichern</button>
          <button type="button" id="btn-import-backup" class="btn-secondary">📂 Backup laden</button>
        </div>
      </section>
    `;

    return `
      <div class="archive-grid">
        ${leaderboardHtml}
        <section class="card stack">
          <span class="section-label" style="margin-bottom: 0;">Gespeicherte Spiele (${archive.length})</span>
          ${archive.length === 0
            ? '<p class="text-sm text-muted" style="margin: 0;">Noch keine abgeschlossenen Spiele im Archiv.</p>'
            : `<div class="archive-scroll-list">
                ${archive.map((g) => {
                  const ranked = [...g.players].sort((a, b) => b.score - a.score);
                  const phaseCount = g.phases ?? g.rounds ?? 0;
                  return `
                    <div class="archive-card">
                      <div class="row-between">
                        <span class="fw-extra text-sm">📅 ${escapeHtml(g.date)}</span>
                        <span class="text-xs text-muted">${phaseCount} ${phaseCount === 1 ? 'Phase' : 'Phasen'}</span>
                      </div>
                      <div class="chip-wrap">
                        ${ranked.map((p, idx) => `
                          <span class="delta-chip ${p.score >= 0 ? 'pos' : 'neg'}">${idx + 1}. ${escapeHtml(p.name)}: ${formatSigned(p.score)}</span>
                        `).join('')}
                      </div>
                      <div class="archive-actions">
                        <button type="button" data-share-archive="${g.id}" class="btn-mini-action">📤 Teilen</button>
                        <button type="button" data-delete-archive="${g.id}" class="btn-mini-action danger">🗑️ Löschen</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>`
          }
          ${showBackBtn ? '<button type="button" id="btn-back-setup-bottom" class="btn-secondary">← Zurück zum Start</button>' : ''}
        </section>
      </div>
    `;
  }

  function renderArchiveScreen(ctx) {
    return `
      <header class="top-header">
        <div class="header-row">
          <div class="brand">
            <div class="brand-icon">🏆</div>
            <div>
              <h1 class="brand-title">Archiv</h1>
              <div class="brand-sub">Ewige Bestenliste</div>
            </div>
          </div>
          <div class="header-actions">
            <button type="button" id="btn-back-setup" class="icon-btn" title="Zurück">✕</button>
          </div>
        </div>
      </header>
      <main class="main-content">
        ${renderArchiveContent(ctx.archive, ctx.profiles, true)}
      </main>
    `;
  }

  // ==========================================================================
  // MODAL TEMPLATES
  // ==========================================================================
  function renderPlayerStatsModalHtml(state, playerIdx) {
    const { computePlayerStats, formatSigned } = Herzln.logic;
    const player = state.players[playerIdx];
    const stats = computePlayerStats(state, playerIdx);
    const ranked = state.players
      .map((p, i) => ({ score: p.score, i }))
      .sort((a, b) => b.score - a.score);
    const rankPos = ranked.findIndex((r) => r.i === playerIdx) + 1;

    const rows = [
      { icon: '♣', label: 'Stiche', count: stats.sticheCount, pts: stats.stichePts, isHeart: false },
      { icon: '♥', label: 'Herz-Karten', count: stats.herzCount, pts: stats.herzPts, isHeart: true },
      { icon: '♠', label: 'Ober', count: stats.oberCount, pts: stats.oberPts, isHeart: false },
      { icon: '♔', label: 'Herz König', count: stats.kingCount, pts: stats.kingPts, isHeart: true }
    ];

    return `
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(player.name)}</h3>
        <button type="button" id="modal-close" class="modal-close" aria-label="Schließen">✕</button>
      </div>
      <div class="stat-hero">
        <div>
          <div class="stat-hero-rank">Aktuell ${rankPos}. Platz</div>
          <div class="stat-hero-score">${formatSigned(player.score)} Pkt.</div>
        </div>
        <div style="font-size: 32px;">📊</div>
      </div>
      <span class="section-label">Kassierte Stiche & Karten</span>
      <div class="stat-list">
        ${rows.map((r) => `
          <div class="stat-row">
            <div class="stat-row-left">
              <div class="stat-icon ${r.isHeart ? 'text-heart' : ''}">${r.icon}</div>
              <span class="fw-bold text-sm">${r.label}</span>
            </div>
            <div class="stat-row-right">
              <span class="stat-count-pill">${r.count}×</span>
              <span class="fw-extra text-sm ${scoreClass(r.pts)}" style="min-width: 58px; text-align: right;">${formatSigned(r.pts)} Pkt.</span>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="stat-unter-box">
        <div class="row-between">
          <span class="fw-extra text-sm">★ Unter ansetzen</span>
          <span class="fw-extra text-sm ${scoreClass(stats.unterPts)}">${formatSigned(stats.unterPts)} Pkt.</span>
        </div>
        <div class="unter-ranks-grid">
          ${stats.unterRanks.map((cnt, rIdx) => `
            <div class="unter-rank-pill">
              <div class="text-xs text-muted fw-bold">${rIdx + 1}. Platz</div>
              <div class="fw-extra" style="font-size: 16px; margin-top: 2px;">${cnt}×</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderRulesModalHtml() {
    return `
      <div class="modal-header">
        <h3 class="modal-title">📖 Regelwerk: Herzln</h3>
        <button type="button" id="modal-close" class="modal-close" aria-label="Schließen">✕</button>
      </div>
      <div class="rules-content">
        <p class="rules-intro">
          <strong>Herzln (mit Schnapskarten)</strong> ist ein österreichisches Stich- und Anlegespiel für 3 oder 4 Spieler, bei dem in den ersten vier Phasen Minuspunkte vermieden werden und in der fünften Phase der angesammelte Punkte-Topf wieder unter den Spielern aufgeteilt wird.
        </p>
        <div class="rules-section">
          <h4>1. Karten &amp; Vorbereitung</h4>
          <p>Gespielt wird mit doppeldeutschen Karten (Schnapskarten: Eichel, Laub/Grün, Herz, Schelle). Die VIer-Karten kommen dabei nie ins Spiel.</p>
          <ul class="rules-list">
            <li><strong>Kartenreihenfolge (niedrig → hoch):</strong> VII – VIII – IX – X – Unter – Ober – König – Ass (Sau)</li>
            <li><strong>Bei 4 Spielern (32 Karten):</strong> Alle vier VIIer-Karten bleiben im Spiel. Jeder Spieler erhält 8 Karten (8 Stiche pro Phase).</li>
            <li><strong>Bei 3 Spielern (30 Karten):</strong> Zwei beliebige VIIer-Karten werden aussortiert – <strong>Herz VII</strong> muss jedoch im Spiel bleiben, damit immer alle 8 Herz-Karten im Deck sind. Jeder Spieler erhält 10 Karten (10 Stiche pro Phase).</li>
            <li><strong>Geber:</strong> Zu Beginn wird ein Start-Geber bestimmt. Nach jeder einzelnen Phase wechselt der Geber im Uhrzeigersinn zum nächsten Spieler.</li>
          </ul>
        </div>
        <div class="rules-section">
          <h4>2. Spielablauf &amp; Grundregeln</h4>
          <p>Ein vollständiger Durchgang besteht aus <strong>5 aufeinanderfolgenden Phasen</strong>.</p>
          <h5>Grundregeln für die Stich-Phasen (Phasen 1 bis 4)</h5>
          <ul class="rules-list">
            <li><strong>Kein Trumpf:</strong> Alle vier Farben sind gleichwertig.</li>
            <li><strong>Farbzwang:</strong> Die ausgespielte Farbe muss bedient werden. Wer die Farbe nicht hat, darf eine beliebige andere Karte abwerfen.</li>
            <li><strong>Kein Stichzwang:</strong> Man muss eine ausgespielte Karte nicht überstechen.</li>
            <li><strong>Stichgewinn:</strong> Die höchste Karte der ausgespielten Farbe gewinnt den Stich. Wer den Stich macht, spielt zum nächsten Stich aus.</li>
          </ul>
          <div class="rules-callout">
            <strong>Übliche Zusatzregel (Phase 2 &amp; 4):</strong> Herz darf erst ausgespielt werden, wenn man nur noch Herz auf der Hand hat oder bereits einmal Herz auf eine andere Farbe abgeworfen wurde.
          </div>
        </div>
        <div class="rules-section">
          <h4>3. Die 5 Phasen &amp; Punktewertung</h4>
          <p>In den Phasen 1 bis 4 sammeln die Spieler Minuspunkte, die zusammen den Topf bilden (<strong>32 Punkte</strong> bei 4 Spielern, <strong>34 Punkte</strong> bei 3 Spielern). In Phase 5 wird dieser gesamte Topf als Pluspunkte wieder ausgeschüttet.</p>
          <div class="rules-table-wrap">
            <table class="rules-table">
              <thead>
                <tr><th>Phase</th><th>Ziel</th><th>Wertung</th><th>Topf</th></tr>
              </thead>
              <tbody>
                <tr><td><strong>1. Stiche</strong></td><td>Keine Stiche machen</td><td class="text-heart fw-bold">−1 Pkt. / Stich</td><td>8 (4 Sp.)<br/>10 (3 Sp.)</td></tr>
                <tr><td><strong>2. Herz</strong></td><td>Keine Herz-Karten stechen</td><td class="text-heart fw-bold">−1 Pkt. / Herz</td><td>8 Pkt.<br/>(8 Karten)</td></tr>
                <tr><td><strong>3. Ober</strong></td><td>Keine Ober stechen</td><td class="text-heart fw-bold">−2 Pkt. / Ober</td><td>8 Pkt.<br/>(4 Ober)</td></tr>
                <tr><td><strong>4. Herz König</strong></td><td>Nicht den Herz König kassieren</td><td class="text-heart fw-bold">−8 Pkt.</td><td>8 Pkt.<br/>(1 Karte)</td></tr>
                <tr><td><strong>5. Unter ansetzen</strong></td><td>Alle Handkarten zuerst ablegen</td><td class="text-green fw-bold">Pluspunkte nach Platz</td><td>+32 (4 Sp.)<br/>+34 (3 Sp.)</td></tr>
              </tbody>
            </table>
          </div>
          <h5>Details zu Phase 5: Unter ansetzen</h5>
          <p>Diese Phase ist kein Stichspiel, sondern ein Anlegespiel (ähnlich wie Domino):</p>
          <ol class="rules-list">
            <li><strong>Start:</strong> Es werden vier Reihen (eine pro Farbe) auf dem Tisch gebildet, wobei jede Farbe mit dem jeweiligen Unter beginnt. Den ersten Zug macht immer der Spieler mit dem Herz-Unter; danach geht es im Uhrzeigersinn weiter.</li>
            <li><strong>Anlegen:</strong> Wer am Zug ist, legt genau eine passende Karte an eine bestehende Reihe an – lückenlos nach oben (Ober → König → Ass) oder nach unten (X → IX → VIII → VII) – oder eröffnet mit einem weiteren Unter eine neue Farbe.</li>
            <li><strong>Aussetzen:</strong> Wer keine passende Karte anlegen kann, muss passen.</li>
            <li><strong>Wertung:</strong> Sobald ein Spieler seine letzte Karte ablegt, belegt er den 1. Platz. Die übrigen Spieler spielen weiter, bis alle Plätze feststehen.</li>
          </ol>
          <h5>Aufteilung des Topfes (Pluspunkte)</h5>
          <div class="rules-payout-grid">
            <div class="rules-payout-box">
              <div class="fw-extra">4 Spieler (Topf: 32 Pkt.)</div>
              <div>1. Platz: <strong class="text-green">+15 Pkt.</strong></div>
              <div>2. Platz: <strong class="text-green">+10 Pkt.</strong></div>
              <div>3. Platz: <strong class="text-green">+5 Pkt.</strong></div>
              <div>4. Platz: <strong class="text-green">+2 Pkt.</strong></div>
            </div>
            <div class="rules-payout-box">
              <div class="fw-extra">3 Spieler (Topf: 34 Pkt.)</div>
              <div>1. Platz: <strong class="text-green">+20 Pkt.</strong></div>
              <div>2. Platz: <strong class="text-green">+10 Pkt.</strong></div>
              <div>3. Platz: <strong class="text-green">+4 Pkt.</strong></div>
            </div>
          </div>
        </div>
        <div class="rules-section">
          <h4>4. Spielende &amp; Sieger</h4>
          <p>Nach Phase 5 ist ein Durchgang abgeschlossen und der nächste Durchgang beginnt wieder bei Phase 1 (Stiche). Da die Pluspunkte aus Phase 5 exakt den Minuspunkten aus den Phasen 1 bis 4 entsprechen, ergibt die Summe aller Spielerkonten nach jedem vollständigen Durchgang genau <strong>0</strong>.</p>
          <p>Gespielt wird so lange, wie die Runde möchte (z. B. bis jeder Spieler einmal in jeder Phase Geber war). Sieger ist am Ende, wer den höchsten Gesamtpunktestand erreicht.</p>
          <div class="rules-callout">
            Hinweis: Alle Punktewerte sowie die Aufteilung beim Unter ansetzen lassen sich in den Einstellungen (⚙️) flexibel als Hausregeln anpassen.
          </div>
        </div>
        <button type="button" id="rules-close-bottom" class="btn-emerald">Verstanden</button>
      </div>
    `;
  }

  function renderSettingsModalHtml(ctx) {
    const { state, theme, wakeLockEnabled, canInstall } = ctx;
    const { getPointValues, getPotTotal, getCurrentPayouts, getPhaseTargetCount } = Herzln.logic;
    const count = state.playerCount;
    const pv = getPointValues(state);
    const pot = getPotTotal(state, count);
    const payouts = getCurrentPayouts(state);
    const payoutSum = payouts.reduce((a, b) => a + b, 0);

    const phasePointConfigs = [
      { key: 'stiche', label: 'Stiche (je Stich)', sub: `${getPhaseTargetCount(0, count)} Stiche = ${getPhaseTargetCount(0, count) * pv.stiche} Pkt.` },
      { key: 'herz', label: 'Herz (je Karte)', sub: `${getPhaseTargetCount(1, count)} Karten = ${getPhaseTargetCount(1, count) * pv.herz} Pkt.` },
      { key: 'ober', label: 'Ober (je Karte)', sub: `${getPhaseTargetCount(2, count)} Ober = ${getPhaseTargetCount(2, count) * pv.ober} Pkt.` },
      { key: 'herzkoenig', label: 'Herz König', sub: `1 Karte = ${pv.herzkoenig} Pkt.` }
    ];

    return `
      <div class="modal-header">
        <h3 class="modal-title">Einstellungen</h3>
        <button type="button" id="modal-close" class="modal-close" aria-label="Schließen">✕</button>
      </div>

      <div class="stack">
        <div>
          <span class="section-label">Spielernamen</span>
          <div class="grid-2">
            ${state.players.map((p, idx) => `
              <input type="text" class="text-input" data-modal-name="${idx}" value="${escapeHtml(p.name)}" maxlength="18" />
            `).join('')}
          </div>
        </div>

        <div class="toggle-box stack-sm">
          <div class="toggle-row">
            <div>
              <div class="toggle-title">Dark Mode 🌙</div>
              <div class="toggle-desc">Dunkles Design für den Spielabend</div>
            </div>
            <button type="button" id="modal-toggle-theme" role="switch" aria-checked="${theme === 'dark'}" class="switch ${theme === 'dark' ? 'on' : ''}">
              <span class="switch-knob"></span>
            </button>
          </div>
          <div class="toggle-row" style="padding-top: 10px; border-top: 1px solid var(--border);">
            <div>
              <div class="toggle-title">Bildschirm wach halten 👁️</div>
              <div class="toggle-desc">Verhindert automatisches Sperren</div>
            </div>
            <button type="button" id="modal-toggle-wakelock" role="switch" aria-checked="${wakeLockEnabled}" class="switch ${wakeLockEnabled ? 'on' : ''}">
              <span class="switch-knob"></span>
            </button>
          </div>
        </div>

        <div class="toggle-box">
          <div class="toggle-row">
            <div>
              <div class="toggle-title">Punkte-Modus</div>
              <div class="toggle-desc">Punkte zählen & Topf aufteilen</div>
            </div>
            <button type="button" id="modal-toggle-points" role="switch" aria-checked="${state.pointsMode}" class="switch ${state.pointsMode ? 'on' : ''}">
              <span class="switch-knob"></span>
            </button>
          </div>
        </div>

        ${state.pointsMode ? `
          <div class="toggle-box">
            <div class="row-between" style="margin-bottom: 10px;">
              <span class="text-xs fw-extra" style="text-transform: uppercase; letter-spacing: 0.05em;">Punkte pro Phase</span>
              <span class="text-xs fw-bold text-muted">Topf: ${pot} Pkt.</span>
            </div>
            <div class="stack-sm">
              ${phasePointConfigs.map((cfg) => `
                <div class="payout-row">
                  <div>
                    <div class="text-sm fw-bold">${cfg.label}</div>
                    <div class="text-xs text-muted">${cfg.sub}</div>
                  </div>
                  <div class="stepper-mini">
                    <button type="button" class="mini-btn" data-modal-pv-dec="${cfg.key}" ${pv[cfg.key] <= 0 ? 'disabled' : ''}>−</button>
                    <span class="mini-val">${pv[cfg.key]}</span>
                    <button type="button" class="mini-btn" data-modal-pv-inc="${cfg.key}">+</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="toggle-box">
            <div class="row-between" style="margin-bottom: 10px;">
              <span class="text-xs fw-extra" style="text-transform: uppercase; letter-spacing: 0.05em;">Unter ansetzen (Aufteilung)</span>
              <span class="text-xs fw-extra ${payoutSum === pot ? 'text-green' : 'text-muted'}">Summe: ${payoutSum} Pkt.</span>
            </div>
            <div class="stack-sm">
              ${payouts.map((val, r) => `
                <div class="payout-row">
                  <span class="text-sm fw-bold">${r + 1}. Platz</span>
                  <div class="stepper-mini">
                    <button type="button" class="mini-btn" data-modal-payout-dec="${r}" ${val <= 0 ? 'disabled' : ''}>−</button>
                    <span class="mini-val">${val}</span>
                    <button type="button" class="mini-btn" data-modal-payout-inc="${r}">+</button>
                  </div>
                </div>
              `).join('')}
            </div>
            ${payoutSum !== pot ? `
              <div class="text-xs text-muted" style="margin-top: 8px;">
                Hinweis: Summe (${payoutSum} Pkt.) weicht vom Runden-Topf (${pot} Pkt.) ab – frei anpassbar.
              </div>
            ` : ''}
            <div style="margin-top: 10px;">
              <button type="button" id="modal-reset-all-points" class="btn-secondary" style="padding: 10px 12px; font-size: 13px;">
                Auf Standard zurücksetzen
              </button>
            </div>
          </div>
        ` : ''}

        <div class="toggle-box stack-sm">
          <div class="toggle-title">Datensicherung (Backup)</div>
          <div class="toggle-desc">Exportiere Spielstände, Profile & Archiv als JSON-Datei.</div>
          <div class="grid-2" style="margin-top: 4px;">
            <button type="button" id="modal-export-backup" class="btn-secondary">💾 Exportieren</button>
            <button type="button" id="modal-import-backup" class="btn-secondary">📂 Importieren</button>
          </div>
        </div>

        ${canInstall ? `
          <button type="button" id="modal-install-app" class="btn-emerald">📲 App installieren</button>
        ` : ''}

        <button type="button" id="modal-open-rules" class="btn-secondary">📖 Spielanleitung & Regeln</button>
        <button type="button" id="modal-new-game-ask" class="btn-danger-soft">Neues Spiel starten</button>
      </div>
    `;
  }

  function renderArchiveConfirmModalHtml(alreadyArchived) {
    return `
      <div style="text-align: center; padding: 6px 2px;">
        <div style="font-size: 36px; margin-bottom: 8px;">🏆</div>
        <h3 class="modal-title" style="margin-bottom: 8px;">
          ${alreadyArchived ? 'Spiel ist bereits archiviert' : 'Spiel abschließen & archivieren?'}
        </h3>
        <p class="text-sm text-muted" style="margin: 0 0 18px;">
          ${alreadyArchived
            ? 'Dieser Spielstand wurde schon im Archiv gespeichert. Du kannst direkt eine Revanche starten.'
            : 'Der aktuelle Stand wird dauerhaft in der Ewigen Bestenliste gespeichert.'}
        </p>
        <div class="stack-sm">
          <button type="button" id="arch-save-rematch" class="btn-emerald">
            ${alreadyArchived ? 'Revanche starten' : 'Speichern & Revanche starten'}
          </button>
          ${!alreadyArchived ? '<button type="button" id="arch-save-only" class="btn-secondary">Speichern & Archiv ansehen</button>' : ''}
          <button type="button" id="arch-cancel" class="link-btn" style="margin-top: 4px;">Abbrechen</button>
        </div>
      </div>
    `;
  }

  function renderConfirmDeleteArchiveModalHtml(game) {
    return `
      <div style="text-align: center; padding: 8px 4px;">
        <div style="font-size: 36px; margin-bottom: 8px;">🗑️</div>
        <h3 class="modal-title" style="margin-bottom: 8px;">Archiv-Spiel löschen?</h3>
        <p class="text-sm text-muted" style="margin: 0 0 20px;">
          Das Spiel vom <strong>${escapeHtml(game.date)}</strong> wird aus dem Archiv und der Ewigen Bestenliste entfernt.
        </p>
        <div class="grid-2">
          <button type="button" id="confirm-del-cancel" class="btn-secondary">Abbrechen</button>
          <button type="button" id="confirm-del-yes" class="btn-primary" style="padding: 13px 16px; font-size: 14px;">Ja, löschen</button>
        </div>
      </div>
    `;
  }

  function renderConfirmNewGameModalHtml() {
    return `
      <div style="text-align: center; padding: 8px 4px;">
        <div style="font-size: 36px; margin-bottom: 8px;" class="text-heart">♥</div>
        <h3 class="modal-title" style="margin-bottom: 8px;">Neues Spiel starten?</h3>
        <p class="text-sm text-muted" style="margin: 0 0 20px;">
          Der aktuelle Punktestand und Verlauf werden zurückgesetzt (kann direkt rückgängig gemacht werden). Die Spielernamen bleiben erhalten.
        </p>
        <div class="grid-2">
          <button type="button" id="confirm-cancel" class="btn-secondary">Abbrechen</button>
          <button type="button" id="confirm-yes" class="btn-primary" style="padding: 13px 16px; font-size: 14px;">Ja, neu starten</button>
        </div>
      </div>
    `;
  }

  function renderProfilesModalHtml(archive, profiles) {
    const gameCounts = {};
    archive.forEach((g) => {
      (g.players || []).forEach((p) => {
        if (p.id) gameCounts[p.id] = (gameCounts[p.id] || 0) + 1;
      });
    });

    return `
      <div class="modal-header">
        <h3 class="modal-title">👥 Spieler verwalten</h3>
        <button type="button" id="modal-close" class="modal-close" aria-label="Schließen">✕</button>
      </div>
      <div class="stack">
        ${profiles.length >= 2 ? `
          <div class="toggle-box stack-sm">
            <div>
              <div class="toggle-title">Duplikate / Typos zusammenführen</div>
              <div class="toggle-desc">Überträgt alle Spiele von Spieler A auf Spieler B (z. B. „Niko“ → „Nico“).</div>
            </div>
            <div class="stack-sm" style="margin-top: 4px;">
              <div>
                <label class="input-label">Entfernen (Typo / doppelt)</label>
                <select id="merge-from" class="select-input">
                  ${profiles.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${gameCounts[p.id] || 0} Spiele)</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="input-label">Zusammenführen in (behalten)</label>
                <select id="merge-to" class="select-input">
                  ${profiles.map((p, idx) => `<option value="${escapeHtml(p.id)}" ${idx === 1 ? 'selected' : ''}>${escapeHtml(p.name)} (${gameCounts[p.id] || 0} Spiele)</option>`).join('')}
                </select>
              </div>
              <button type="button" id="btn-do-merge" class="btn-emerald" style="padding: 11px 14px; font-size: 14px;">Zusammenführen</button>
            </div>
          </div>
        ` : ''}
        <div>
          <span class="section-label">Bekannte Spieler (${profiles.length})</span>
          ${profiles.length === 0
            ? '<p class="text-sm text-muted" style="margin: 0;">Noch keine Spieler gespeichert.</p>'
            : `<div class="stack-sm">
                ${profiles.map((p) => {
                  const cnt = gameCounts[p.id] || 0;
                  return `
                    <div class="profile-manage-row">
                      <input type="text" class="text-input" data-rename-input="${escapeHtml(p.id)}" value="${escapeHtml(p.name)}" maxlength="18" style="padding: 9px 11px; font-size: 14px;" />
                      <button type="button" class="btn-icon-sm save" data-rename-save="${escapeHtml(p.id)}" title="Namen speichern">✓</button>
                      <button type="button" class="btn-icon-sm danger" data-delete-profile="${escapeHtml(p.id)}" title="${cnt > 0 ? 'Hat noch Archiv-Spiele' : 'Profil löschen'}" ${cnt > 0 ? 'disabled' : ''}>🗑️</button>
                    </div>
                  `;
                }).join('')}
              </div>`
          }
        </div>
      </div>
    `;
  }

  Herzln.ui = {
    escapeHtml,
    renderSetup,
    renderGame,
    renderArchiveScreen,
    renderPlayerStatsModalHtml,
    renderRulesModalHtml,
    renderSettingsModalHtml,
    renderArchiveConfirmModalHtml,
    renderConfirmDeleteArchiveModalHtml,
    renderConfirmNewGameModalHtml,
    renderProfilesModalHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
