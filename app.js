/**
 * ==========================================================================
 * HERZLN - APPLICATION CONTROLLER, EVENTS, ACCESSIBILITY & PWA LIFECYCLE
 * ==========================================================================
 */
(function (root) {
  'use strict';

  const Herzln = root.Herzln = root.Herzln || {};
  const storage = Herzln.storage;
  const logic = Herzln.logic;
  const ui = Herzln.ui;

  let state = storage.loadState();
  let archive = storage.loadArchive();
  let profiles = storage.loadProfiles();
  let theme = storage.loadTheme();

  let wakeLockEnabled = false;
  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let toastTimer = null;

  // Unified breakpoint matching styles.css exactly: @media (min-width: 1024px) and (min-height: 600px)
  const WIDE_LAYOUT_MQ = '(min-width: 1024px) and (min-height: 600px)';

  function isWideLayout() {
    return !!(window.matchMedia && window.matchMedia(WIDE_LAYOUT_MQ).matches);
  }

  // ==========================================================================
  // THEME & WAKE LOCK
  // ==========================================================================
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme);
    storage.saveTheme(theme);
  }

  function toggleTheme() {
    theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    render();
    showToast(theme === 'dark' ? 'Dark Mode aktiviert 🌙' : 'Light Mode aktiviert ☀️');
  }

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) {
      wakeLockEnabled = false;
      showToast('Bildschirm wach halten wird von diesem Browser nicht unterstützt.');
      render();
      return;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    } catch (err) {
      wakeLockEnabled = false;
      showToast('Wake Lock konnte nicht aktiviert werden.');
      render();
    }
  }

  async function releaseWakeLock() {
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch (e) {}
      wakeLockSentinel = null;
    }
  }

  async function toggleWakeLock() {
    if (!('wakeLock' in navigator)) {
      showToast('Wake Lock wird von diesem Browser nicht unterstützt.');
      return;
    }
    wakeLockEnabled = !wakeLockEnabled;
    if (wakeLockEnabled) {
      await requestWakeLock();
      if (wakeLockEnabled) showToast('Bildschirm bleibt wach 👁️');
    } else {
      await releaseWakeLock();
      showToast('Bildschirm-Sperre wieder normal.');
    }
    render();
  }

  document.addEventListener('visibilitychange', async () => {
    if (wakeLockEnabled && document.visibilityState === 'visible') {
      await requestWakeLock();
    }
  });

  // ==========================================================================
  // TOAST (WITH OPTIONAL UNDO ACTION)
  // ==========================================================================
  function showToast(msg, actionLabel = null, actionCallback = null) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.innerHTML = '';

    const span = document.createElement('span');
    span.textContent = msg;
    toast.appendChild(span);

    if (actionLabel && typeof actionCallback === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action-btn';
      btn.textContent = actionLabel;
      btn.onclick = () => {
        clearTimeout(toastTimer);
        toast.classList.remove('show', 'has-action');
        actionCallback();
      };
      toast.appendChild(btn);
      toast.classList.add('has-action');
    } else {
      toast.classList.remove('has-action');
    }

    toast.classList.add('show');
    clearTimeout(toastTimer);
    const duration = actionLabel ? 5500 : 2400;
    toastTimer = setTimeout(() => {
      toast.classList.remove('show', 'has-action');
    }, duration);
  }

  // ==========================================================================
  // HOLD-TO-REPEAT (SWIPE-SAFE & KEYBOARD ACCESSIBLE)
  // ==========================================================================
  let holdTimeout = null;
  let holdSteps = 0;
  let holdActionFn = null;
  let holdFired = false;
  let pointerStart = null;
  let pointerMoved = false;
  let activePointerEl = null;

  function stopHold() {
    if (holdTimeout) {
      clearTimeout(holdTimeout);
      holdTimeout = null;
    }
    holdSteps = 0;
    holdActionFn = null;
    pointerStart = null;
    pointerMoved = false;
    activePointerEl = null;
  }

  function runHoldStep() {
    if (!holdActionFn) return;
    holdFired = true;
    const keepGoing = holdActionFn();
    if (keepGoing === false) {
      stopHold();
      return;
    }
    holdSteps += 1;
    const delay = holdSteps >= 12 ? 40 : holdSteps >= 5 ? 70 : 130;
    holdTimeout = setTimeout(runHoldStep, delay);
  }

  /**
   * Attaches swipe-safe press/hold and keyboard (Enter / Space) support.
   * Swipes starting on +/- buttons will not accidentally increment/decrement.
   */
  function attachHoldAction(el, actionFn) {
    if (!el) return;
    el.classList.add('hold-btn');
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      if (el.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      stopHold();
      activePointerEl = el;
      holdActionFn = actionFn;
      holdFired = false;
      pointerMoved = false;
      pointerStart = { x: e.clientX, y: e.clientY };
      holdSteps = 0;
      holdTimeout = setTimeout(runHoldStep, 350);
    });

    el.addEventListener('pointermove', (e) => {
      if (!pointerStart || activePointerEl !== el) return;
      const dx = Math.abs(e.clientX - pointerStart.x);
      const dy = Math.abs(e.clientY - pointerStart.y);
      if (dx > 10 || dy > 10) {
        pointerMoved = true;
        if (holdTimeout) {
          clearTimeout(holdTimeout);
          holdTimeout = null;
        }
      }
    });

    el.addEventListener('pointerup', () => {
      if (activePointerEl !== el) return;
      const shouldFireSingle = !holdFired && !pointerMoved && !el.disabled;
      const fn = holdActionFn;
      stopHold();
      if (shouldFireSingle && fn) fn();
    });

    // Keyboard accessibility (Enter / Space)
    el.addEventListener('keydown', (e) => {
      if (el.disabled) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        actionFn();
      }
    });
  }

  window.addEventListener('pointercancel', stopHold);
  window.addEventListener('blur', stopHold);

  // Prevent iPad double-tap zoom on buttons/counters while preserving two-finger pinch zoom
  document.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, .counter-row, .hold-btn')) {
      e.preventDefault();
    }
  }, { passive: false });

  // ==========================================================================
  // BACKUP EXPORT & IMPORT (JSON)
  // ==========================================================================
  function exportBackup() {
    try {
      const payload = storage.buildBackupPayload(state, archive, profiles, theme);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `herzln-backup-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup gespeichert 💾');
    } catch (e) {
      showToast('Backup konnte nicht erstellt werden.');
    }
  }

  function triggerImportBackup() {
    const input = document.getElementById('backup-import-input');
    if (!input) return;
    input.value = '';
    input.click();
  }

  const importInput = document.getElementById('backup-import-input');
  if (importInput) {
    importInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = storage.parseBackupPayload(String(reader.result || ''));
          state = imported.state;
          archive = imported.archive;
          profiles = imported.profiles;
          if (imported.theme) {
            theme = imported.theme;
            applyTheme();
          }
          logic.migrateLegacyData(state, archive, profiles);
          storage.saveState(state);
          storage.saveArchive(archive);
          storage.saveProfiles(profiles);
          closeModal();
          render();
          showToast('Backup erfolgreich wiederhergestellt ✓');
        } catch (err) {
          showToast('Ungültige Backup-Datei.');
        }
      };
      reader.readAsText(file);
    });
  }

  // ==========================================================================
  // SHARE & PWA INSTALL
  // ==========================================================================
  async function shareText(text) {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Herzln – Ergebnis', text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('Ergebnis kopiert! 📋');
        return;
      }
    } catch (e) {}

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Ergebnis kopiert! 📋');
    } catch (e) {
      showToast('Kopieren fehlgeschlagen.');
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    render();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    render();
    showToast('Herzln wurde installiert 🎉');
  });

  async function triggerInstallApp() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch (e) {}
    deferredInstallPrompt = null;
    render();
  }

  // ==========================================================================
  // MODALS (WITH ESCAPE-KEY SUPPORT)
  // ==========================================================================
  function openModalHtml(html) {
    const overlay = document.getElementById('modal-overlay');
    const box = document.getElementById('modal-box');
    box.innerHTML = html;
    overlay.classList.add('open');
    const closeBtn = document.getElementById('modal-close');
    if (closeBtn) closeBtn.onclick = closeModal;
    return box;
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay && overlay.classList.contains('open')) {
      overlay.classList.remove('open');
      render();
    }
  }

  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const overlay = document.getElementById('modal-overlay');
      if (overlay && overlay.classList.contains('open')) {
        closeModal();
      }
    }
  });

  function openPlayerStatsModal(playerIdx) {
    if (!state.players[playerIdx]) return;
    openModalHtml(ui.renderPlayerStatsModalHtml(state, playerIdx));
  }

  function openRulesModal() {
    openModalHtml(ui.renderRulesModalHtml());
    const closeBottom = document.getElementById('rules-close-bottom');
    if (closeBottom) closeBottom.onclick = closeModal;
  }

  function openArchiveConfirmModal() {
    const alreadyArchived = logic.isAlreadyArchived(state);
    openModalHtml(ui.renderArchiveConfirmModalHtml(alreadyArchived));
    const btnRematch = document.getElementById('arch-save-rematch');
    if (btnRematch) btnRematch.onclick = () => handleArchiveGame(true);
    const btnSaveOnly = document.getElementById('arch-save-only');
    if (btnSaveOnly) btnSaveOnly.onclick = () => handleArchiveGame(false);
    const btnCancel = document.getElementById('arch-cancel');
    if (btnCancel) btnCancel.onclick = closeModal;
  }

  function handleArchiveGame(startRematch) {
    const res = logic.archiveCurrentGame(state, archive, profiles, startRematch);
    if (!res.ok) {
      closeModal();
      showToast('Dieses Spiel ist bereits im Archiv.');
      return;
    }
    storage.saveArchive(archive);
    storage.saveProfiles(profiles);
    storage.saveState(state);
    closeModal();
    render();
    showToast(startRematch ? 'Archiviert! Revanche gestartet 🃏' : 'Spiel im Archiv gespeichert 🏆');
  }

  function openConfirmDeleteArchiveModal(gameId) {
    const idx = archive.findIndex((g) => g.id === gameId);
    if (idx === -1) return;
    const game = archive[idx];
    openModalHtml(ui.renderConfirmDeleteArchiveModalHtml(game));
    document.getElementById('confirm-del-cancel').onclick = closeModal;
    document.getElementById('confirm-del-yes').onclick = () => {
      const removed = archive.splice(idx, 1)[0];
      storage.saveArchive(archive);
      closeModal();
      render();
      showToast('Spiel aus dem Archiv gelöscht.', 'Rückgängig', () => {
        archive.splice(idx, 0, removed);
        storage.saveArchive(archive);
        render();
        showToast('Archiv-Spiel wiederhergestellt ✓');
      });
    };
  }

  function openConfirmNewGameModal() {
    openModalHtml(ui.renderConfirmNewGameModalHtml());
    document.getElementById('confirm-cancel').onclick = closeModal;
    document.getElementById('confirm-yes').onclick = () => {
      const prevSnapshot = JSON.parse(JSON.stringify(state));
      state.screen = 'setup';
      state.history = [];
      state.archivedAtHistoryLen = null;
      logic.resetPhaseInputs(state);
      storage.saveState(state);
      closeModal();
      render();
      showToast('Spiel zurückgesetzt.', 'Rückgängig', () => {
        state = storage.sanitizeState(prevSnapshot);
        storage.saveState(state);
        render();
        showToast('Spielstand wiederhergestellt ✓');
      });
    };
  }

  function openSettingsModal() {
    const box = openModalHtml(ui.renderSettingsModalHtml({
      state,
      theme,
      wakeLockEnabled,
      canInstall: !!deferredInstallPrompt
    }));

    const count = state.playerCount;

    box.querySelectorAll('[data-modal-name]').forEach((input) => {
      input.oninput = () => {
        const idx = Number(input.dataset.modalName);
        logic.renameActivePlayer(state, profiles, idx, input.value);
        storage.saveProfiles(profiles);
        storage.saveState(state);
      };
    });

    document.getElementById('modal-toggle-theme').onclick = () => {
      toggleTheme();
      openSettingsModal();
    };

    document.getElementById('modal-toggle-wakelock').onclick = async () => {
      await toggleWakeLock();
      openSettingsModal();
    };

    document.getElementById('modal-toggle-points').onclick = () => {
      state.pointsMode = !state.pointsMode;
      state.activeTab = 'play';
      logic.resetPhaseInputs(state);
      storage.saveState(state);
      render();
      openSettingsModal();
    };

    box.querySelectorAll('[data-modal-pv-dec]').forEach((btn) => {
      const key = btn.dataset.modalPvDec;
      attachHoldAction(btn, () => {
        if (state.pointValues[key] <= 0) return false;
        state.pointValues[key] -= 1;
        storage.saveState(state);
        openSettingsModal();
        return state.pointValues[key] > 0;
      });
    });

    box.querySelectorAll('[data-modal-pv-inc]').forEach((btn) => {
      const key = btn.dataset.modalPvInc;
      attachHoldAction(btn, () => {
        state.pointValues[key] += 1;
        storage.saveState(state);
        openSettingsModal();
        return true;
      });
    });

    box.querySelectorAll('[data-modal-payout-dec]').forEach((btn) => {
      const r = Number(btn.dataset.modalPayoutDec);
      attachHoldAction(btn, () => {
        if (state.payouts[count][r] <= 0) return false;
        state.payouts[count][r] -= 1;
        storage.saveState(state);
        openSettingsModal();
        return state.payouts[count][r] > 0;
      });
    });

    box.querySelectorAll('[data-modal-payout-inc]').forEach((btn) => {
      const r = Number(btn.dataset.modalPayoutInc);
      attachHoldAction(btn, () => {
        state.payouts[count][r] += 1;
        storage.saveState(state);
        openSettingsModal();
        return true;
      });
    });

    const resetBtn = document.getElementById('modal-reset-all-points');
    if (resetBtn) {
      resetBtn.onclick = () => {
        state.pointValues = { ...storage.DEFAULT_POINT_VALUES };
        state.payouts[count] = [...storage.DEFAULT_PAYOUTS[count]];
        storage.saveState(state);
        openSettingsModal();
        showToast('Alle Punktewerte auf Standard zurückgesetzt.');
      };
    }

    document.getElementById('modal-export-backup').onclick = exportBackup;
    document.getElementById('modal-import-backup').onclick = triggerImportBackup;

    const modalInstallBtn = document.getElementById('modal-install-app');
    if (modalInstallBtn) modalInstallBtn.onclick = triggerInstallApp;

    document.getElementById('modal-open-rules').onclick = openRulesModal;
    document.getElementById('modal-new-game-ask').onclick = openConfirmNewGameModal;
  }

  function openProfilesModal() {
    const box = openModalHtml(ui.renderProfilesModalHtml(archive, profiles));

    const btnMerge = document.getElementById('btn-do-merge');
    if (btnMerge) {
      btnMerge.onclick = () => {
        const fromId = document.getElementById('merge-from').value;
        const toId = document.getElementById('merge-to').value;
        const res = logic.mergeProfiles(state, archive, profiles, fromId, toId);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        storage.saveArchive(archive);
        storage.saveProfiles(profiles);
        storage.saveState(state);
        showToast(`„${res.fromName}“ wurde mit „${res.toName}“ zusammengeführt ✓`);
        openProfilesModal();
      };
    }

    box.querySelectorAll('[data-rename-save]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.renameSave;
        const input = box.querySelector(`[data-rename-input="${CSS.escape(pid)}"]`);
        if (!input) return;
        const res = logic.renameProfile(state, archive, profiles, pid, input.value);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        storage.saveArchive(archive);
        storage.saveProfiles(profiles);
        storage.saveState(state);
        showToast(`Umbenannt in „${res.name}“ ✓`);
        openProfilesModal();
      };
    });

    box.querySelectorAll('[data-delete-profile]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.deleteProfile;
        const res = logic.deleteProfile(state, archive, profiles, pid);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        storage.saveProfiles(profiles);
        storage.saveState(state);
        showToast('Spieler-Profil entfernt.');
        openProfilesModal();
      };
    });
  }

  // ==========================================================================
  // SETUP QUICK-PROFILE TOGGLE
  // ==========================================================================
  function toggleProfileInSetup(profileId) {
    const prof = logic.getProfileById(profiles, profileId);
    if (!prof) return;
    const count = state.playerCount;
    if (!Array.isArray(state.setupProfileIds)) state.setupProfileIds = [null, null, null, null];

    const existingIdx = state.setupProfileIds.slice(0, count).indexOf(profileId);
    if (existingIdx !== -1) {
      state.setupProfileIds[existingIdx] = null;
      state.setupNames[existingIdx] = `Spieler ${existingIdx + 1}`;
      storage.saveState(state);
      render();
      return;
    }

    let targetIdx = -1;
    for (let i = 0; i < count; i++) {
      const curName = (state.setupNames[i] || '').trim();
      if (!state.setupProfileIds[i] && (!curName || logic.isGenericPlayerName(curName))) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1) {
      for (let i = 0; i < count; i++) {
        if (!state.setupProfileIds[i]) {
          targetIdx = i;
          break;
        }
      }
    }

    if (targetIdx === -1) {
      showToast('Alle Plätze belegt – tippe einen gewählten Namen zum Abwählen an.');
      return;
    }

    state.setupProfileIds[targetIdx] = prof.id;
    state.setupNames[targetIdx] = prof.name;
    storage.saveState(state);
    render();
  }

  // ==========================================================================
  // MAIN RENDER & EVENT BINDING
  // ==========================================================================
  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    const ctx = {
      state,
      archive,
      profiles,
      theme,
      wakeLockEnabled,
      canInstall: !!deferredInstallPrompt,
      isWide: isWideLayout()
    };

    try {
      if (state.screen === 'setup') {
        app.innerHTML = ui.renderSetup(ctx);
      } else if (state.screen === 'archive') {
        app.innerHTML = ui.renderArchiveScreen(ctx);
      } else {
        app.innerHTML = ui.renderGame(ctx);
      }
      bindEvents();
    } catch (err) {
      // Recovery guard in case of unexpected runtime state corruption
      state = storage.createDefaultState();
      storage.saveState(state);
      app.innerHTML = ui.renderSetup({ ...ctx, state });
      bindEvents();
    }
  }

  function bindEvents() {
    const btnRules = document.getElementById('btn-rules');
    if (btnRules) btnRules.onclick = openRulesModal;

    const btnTheme = document.getElementById('btn-theme');
    if (btnTheme) btnTheme.onclick = toggleTheme;

    const btnWake = document.getElementById('btn-wakelock');
    if (btnWake) btnWake.onclick = toggleWakeLock;

    const btnInstall = document.getElementById('btn-install-app');
    if (btnInstall) btnInstall.onclick = triggerInstallApp;

    const btnManageProfiles = document.getElementById('btn-manage-profiles');
    if (btnManageProfiles) btnManageProfiles.onclick = openProfilesModal;

    const btnExport = document.getElementById('btn-export-backup');
    if (btnExport) btnExport.onclick = exportBackup;

    const btnImport = document.getElementById('btn-import-backup');
    if (btnImport) btnImport.onclick = triggerImportBackup;

    document.querySelectorAll('[data-share-archive]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.dataset.shareArchive);
        const game = archive.find((g) => g.id === id);
        if (game) {
          shareText(logic.buildShareText(game.players, game.phases ?? game.rounds ?? 0, game.awards, game.date));
        }
      };
    });

    document.querySelectorAll('[data-delete-archive]').forEach((btn) => {
      btn.onclick = () => openConfirmDeleteArchiveModal(Number(btn.dataset.deleteArchive));
    });

    if (state.screen === 'setup') {
      document.querySelectorAll('[data-set-count]').forEach((btn) => {
        btn.onclick = () => {
          state.playerCount = Number(btn.dataset.setCount);
          storage.saveState(state);
          render();
        };
      });

      document.querySelectorAll('[data-quick-profile]').forEach((btn) => {
        btn.onclick = () => toggleProfileInSetup(btn.dataset.quickProfile);
      });

      document.querySelectorAll('[data-setup-name]').forEach((input) => {
        input.oninput = () => {
          const idx = Number(input.dataset.setupName);
          state.setupNames[idx] = input.value;
          if (!Array.isArray(state.setupProfileIds)) state.setupProfileIds = [null, null, null, null];
          const linked = logic.getProfileById(profiles, state.setupProfileIds[idx]);
          if (linked && logic.normalizePlayerName(linked.name) !== logic.normalizePlayerName(input.value)) {
            state.setupProfileIds[idx] = null;
          }
          storage.saveState(state);
        };
      });

      const togglePoints = document.getElementById('toggle-points-setup');
      if (togglePoints) {
        togglePoints.onclick = () => {
          state.pointsMode = !state.pointsMode;
          storage.saveState(state);
          render();
        };
      }

      const startBtn = document.getElementById('start-game-btn');
      if (startBtn) {
        startBtn.onclick = () => {
          logic.startGame(state, profiles);
          storage.saveProfiles(profiles);
          storage.saveState(state);
          render();
          showToast('Spiel gestartet! Viel Spaß beim Herzln.');
        };
      }

      const openArchSetup = document.getElementById('btn-open-archive-setup');
      if (openArchSetup) {
        openArchSetup.onclick = () => {
          state.screen = 'archive';
          render();
        };
      }

      const openRulesSetup = document.getElementById('btn-open-rules-setup');
      if (openRulesSetup) openRulesSetup.onclick = openRulesModal;
    } else if (state.screen === 'archive') {
      const goBack = () => {
        state.screen = 'setup';
        render();
      };
      const back1 = document.getElementById('btn-back-setup');
      const back2 = document.getElementById('btn-back-setup-bottom');
      if (back1) back1.onclick = goBack;
      if (back2) back2.onclick = goBack;
    } else {
      const btnNewGameHeader = document.getElementById('btn-new-game-header');
      if (btnNewGameHeader) btnNewGameHeader.onclick = openConfirmNewGameModal;

      const btnUndo = document.getElementById('btn-undo');
      if (btnUndo) {
        btnUndo.onclick = () => {
          if (logic.undoLastPhase(state)) {
            storage.saveState(state);
            render();
            showToast('Letzte Phase rückgängig gemacht.');
          }
        };
      }

      const btnSettings = document.getElementById('btn-settings');
      if (btnSettings) btnSettings.onclick = openSettingsModal;

      const btnShareCurrent = document.getElementById('btn-share-current');
      if (btnShareCurrent) {
        btnShareCurrent.onclick = () => {
          const phasesCount = state.history.filter((h) => h.type === 'points').length;
          shareText(logic.buildShareText(state.players, phasesCount, logic.computeEveningAwards(state)));
        };
      }

      const btnArchiveCurrent = document.getElementById('btn-archive-current');
      if (btnArchiveCurrent) btnArchiveCurrent.onclick = openArchiveConfirmModal;

      document.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.onclick = () => {
          state.activeTab = btn.dataset.tab;
          storage.saveState(state);
          render();
        };
      });

      document.querySelectorAll('[data-side-tab]').forEach((btn) => {
        btn.onclick = () => {
          state.sidePanelTab = btn.dataset.sideTab;
          storage.saveState(state);
          render();
        };
      });

      document.querySelectorAll('[data-player-stats]').forEach((btn) => {
        btn.onclick = () => openPlayerStatsModal(Number(btn.dataset.playerStats));
      });

      document.querySelectorAll('[data-select-active]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.selectActive);
          if (state.history.length > 0 || state.currentPlayerIndex === idx) return;
          state.currentPlayerIndex = idx;
          storage.saveState(state);
          render();
          showToast(`🃏 Geber: ${state.players[idx].name}`);
        };
      });

      const btnNextSimple = document.getElementById('btn-next-simple');
      if (btnNextSimple) {
        btnNextSimple.onclick = () => {
          logic.advanceTurnWithoutPoints(state);
          storage.saveState(state);
          render();
        };
      }

      document.querySelectorAll('[data-count-dec]').forEach((btn) => {
        const idx = Number(btn.dataset.countDec);
        attachHoldAction(btn, () => {
          if (state.inputCounts[idx] <= 0) return false;
          state.inputCounts[idx] -= 1;
          render();
          return state.inputCounts[idx] > 0;
        });
      });

      document.querySelectorAll('[data-count-inc]').forEach((btn) => {
        const idx = Number(btn.dataset.countInc);
        attachHoldAction(btn, () => {
          const target = logic.getPhaseTargetCount(state.phaseIndex, state.playerCount);
          const sum = state.inputCounts.reduce((a, b) => a + b, 0);
          if (sum >= target) return false;
          state.inputCounts[idx] += 1;
          render();
          return (sum + 1) < target;
        });
      });

      document.querySelectorAll('[data-select-king]').forEach((btn) => {
        btn.onclick = () => {
          state.selectedKingIndex = Number(btn.dataset.selectKing);
          render();
        };
      });

      document.querySelectorAll('[data-toggle-unter]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.toggleUnter);
          const existing = state.unterOrder.indexOf(idx);
          if (existing !== -1) {
            state.unterOrder.splice(existing, 1);
          } else if (state.unterOrder.length < state.playerCount) {
            state.unterOrder.push(idx);
          }
          render();
        };
      });

      const btnResetUnter = document.getElementById('btn-reset-unter');
      if (btnResetUnter) {
        btnResetUnter.onclick = () => {
          state.unterOrder = [];
          render();
        };
      }

      const btnSubmit = document.getElementById('btn-submit-phase');
      if (btnSubmit) {
        btnSubmit.onclick = () => {
          const res = logic.submitPhasePoints(state);
          if (!res.ok) return;
          storage.saveState(state);
          render();
          if (res.completedCycle !== null) {
            showToast(`Durchgang ${res.completedCycle} abgeschlossen!`);
          }
        };
      }
    }
  }

  // Sync active tab when crossing the exact CSS wide-layout breakpoint
  let lastWasWide = isWideLayout();
  window.addEventListener('resize', () => {
    const isWide = isWideLayout();
    if (isWide !== lastWasWide) {
      lastWasWide = isWide;
      if (state.screen === 'game' && state.pointsMode) {
        if (isWide && state.activeTab === 'scores') {
          state.activeTab = 'play';
          storage.saveState(state);
        }
        render();
      }
    }
  });

  // Boot
  window.addEventListener('DOMContentLoaded', () => {
    const mig = logic.migrateLegacyData(state, archive, profiles);
    if (mig.archiveChanged) storage.saveArchive(archive);
    if (mig.profilesChanged) storage.saveProfiles(profiles);
    if (mig.stateChanged) storage.saveState(state);

    applyTheme();
    render();

    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
})(window);
