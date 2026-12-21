/* global document, window, navigator, localStorage */
(() => {
  const fsBtn = document.getElementById('btn-fullscreen-stage');
  const stage = document.querySelector('.play-stage');

  if (fsBtn && stage) {
    fsBtn.addEventListener('click', async () => {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => undefined);
        return;
      }
      if (typeof stage.requestFullscreen === 'function') {
        try {
          await stage.requestFullscreen();
          return;
        } catch {
          // Fall through to expanded CSS fallback
        }
      }
      stage.classList.toggle('play-stage--expanded');
      fsBtn.textContent = stage.classList.contains('play-stage--expanded')
        ? 'Salir de pantalla amplia'
        : 'Pantalla completa';
    });

    document.addEventListener('fullscreenchange', () => {
      const isFs = Boolean(document.fullscreenElement);
      stage.classList.toggle('play-stage--fullscreen', isFs);
      fsBtn.textContent = isFs ? 'Salir de pantalla completa' : 'Pantalla completa';
    });
  }

  // Authoritative mode names injected from shared/modes.json at build time
  let MODE_NAMES = {};
  try {
    const rawNames = stage?.getAttribute('data-mode-names');
    if (rawNames) MODE_NAMES = JSON.parse(rawNames);
  } catch {
    MODE_NAMES = { clasico: 'Clásico', sin_paredes: 'Sin paredes' };
  }

  const DIFF_LABELS = { calm: 'Tranquilo', normal: 'Normal', fast: 'Rápido' };
  const SIZE_LABELS = {
    small: 'Pequeño (10×9)',
    normal: 'Normal (15×15)',
    large: 'Grande (21×19)',
  };
  const VALID_WALL = new Set(['walls', 'wrap']);
  const STRICT_BASE36 = /^[0-9a-z]+$/i;
  const STRICT_DIGIT = /^[1-9]\d*$/;

  function parseFriendFragment(hash) {
    if (!hash || hash.length > 256) return null;
    const idx = hash.indexOf('reto=');
    if (idx < 0) return null;
    const rawToken = hash.slice(idx + 5).split('&')[0] || '';
    if (!rawToken || rawToken.length > 180) return null;
    let decoded = '';
    try {
      decoded = decodeURIComponent(rawToken);
    } catch {
      return null;
    }
    const parts = decoded.split('.');
    if (parts.length !== 8 || !STRICT_DIGIT.test(parts[0]) || Number(parts[0]) !== 1) return null;
    if (
      !STRICT_BASE36.test(parts[1]) ||
      !STRICT_BASE36.test(parts[7]) ||
      !STRICT_DIGIT.test(parts[5])
    ) {
      return null;
    }
    const seed = Number.parseInt(parts[1], 36);
    const targetScore = Number.parseInt(parts[7], 36);
    const foodCount = Number(parts[5]);
    if (
      !Number.isInteger(seed) ||
      seed <= 0 ||
      seed > 0xffffffff ||
      !Number.isInteger(targetScore) ||
      targetScore < 0 ||
      targetScore > 9999 ||
      !Object.hasOwn(MODE_NAMES, parts[2]) ||
      !Object.hasOwn(DIFF_LABELS, parts[3]) ||
      !Object.hasOwn(SIZE_LABELS, parts[4]) ||
      ![1, 3, 5].includes(foodCount) ||
      !VALID_WALL.has(parts[6])
    ) {
      return null;
    }
    return {
      v: 1,
      seed,
      gameMode: parts[2],
      difficulty: parts[3],
      mapSize: parts[4],
      foodCount,
      mode: parts[6],
      targetScore,
    };
  }

  function encodeFriendToken(p) {
    const cleanSeed = Math.max(1, Math.floor(Math.abs(p.seed)) >>> 0);
    const cleanScore = Math.max(0, Math.min(9999, Math.floor(p.score)));
    const compact = [
      1,
      cleanSeed.toString(36),
      p.gameMode,
      p.difficulty,
      p.mapSize,
      p.foodCount,
      p.mode,
      cleanScore.toString(36),
    ].join('.');
    return encodeURIComponent(compact);
  }

  async function resolveMountFn() {
    if (typeof window.__snakeJuegoMount === 'function') return window.__snakeJuegoMount;
    const jsUrl = stage?.getAttribute('data-game-js');
    if (jsUrl) {
      await import(jsUrl);
    }
    return typeof window.__snakeJuegoMount === 'function' ? window.__snakeJuegoMount : null;
  }

  let activeBanner = null;
  function renderIncomingChallenge() {
    if (!stage) return;
    if (activeBanner) {
      activeBanner.remove();
      activeBanner = null;
    }
    const incoming = parseFriendFragment(window.location.hash);
    if (!incoming) return;

    const banner = document.createElement('div');
    banner.className = 'challenge-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Reto de un amigo recibido');

    const modeName = MODE_NAMES[incoming.gameMode] || incoming.gameMode;
    const diffLabel = DIFF_LABELS[incoming.difficulty] || incoming.difficulty;
    const sizeLabel = SIZE_LABELS[incoming.mapSize] || incoming.mapSize;
    const foodLabel = incoming.foodCount === 1 ? '1 manzana' : `${incoming.foodCount} manzanas`;
    const wallLabel = incoming.mode === 'wrap' ? 'Sin paredes' : 'Con paredes';

    const info = document.createElement('p');
    info.textContent = `Reto recibido (marca local compartida: ${incoming.targetScore} puntos) — ${modeName} · ${diffLabel} · ${sizeLabel} · ${foodLabel} · ${wallLabel}.`;

    const actions = document.createElement('div');
    actions.className = 'challenge-banner-actions';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'primary-cta';
    playBtn.textContent = 'Jugar este reto';
    playBtn.addEventListener('click', async () => {
      const mountFn = await resolveMountFn();
      const app = document.getElementById('app');
      if (app && typeof mountFn === 'function') {
        app.innerHTML = '';
        mountFn(app, {
          autoStart: true,
          manageConsent: false,
          runConfig: {
            kind: 'friend',
            version: 1,
            seed: incoming.seed,
            gameMode: incoming.gameMode,
            difficulty: incoming.difficulty,
            mapSize: incoming.mapSize,
            foodCount: incoming.foodCount,
            mode: incoming.mode,
            targetScore: incoming.targetScore,
            challengeSource: 'friend',
          },
        });
      }
    });

    const resetBtn = document.createElement('a');
    resetBtn.className = 'secondary-cta';
    resetBtn.href = '/';
    resetBtn.textContent = 'Volver al juego normal';

    actions.appendChild(playBtn);
    actions.appendChild(resetBtn);
    banner.appendChild(info);
    banner.appendChild(actions);
    stage.prepend(banner);
    activeBanner = banner;
  }

  renderIncomingChallenge();
  window.addEventListener('hashchange', renderIncomingChallenge);

  // Sync Replay button visibility if a valid replay exists
  const replayBtn = document.getElementById('btn-watch-replay');
  function syncReplayBtn() {
    if (!replayBtn) return;
    try {
      const raw = localStorage.getItem('sj.last_replay');
      if (!raw) {
        replayBtn.hidden = true;
        return;
      }
      const parsed = JSON.parse(raw);
      replayBtn.hidden = !(parsed && parsed.v === 1 && typeof parsed.seed === 'number');
    } catch {
      replayBtn.hidden = true;
    }
  }
  syncReplayBtn();

  let shareBar = null;
  window.addEventListener('snake:game-over', (ev) => {
    const d = ev.detail;
    if (!d || !stage) return;

    // Only save normal/daily/friend runs as replay (never overwrite with a replay of itself or tutorial)
    if (d.runKind !== 'replay' && d.runKind !== 'tutorial') {
      try {
        const replay = {
          v: 1,
          seed: d.seed,
          gameMode: d.gameMode,
          mode: d.mode,
          difficulty: d.difficulty,
          mapSize: d.mapSize,
          foodCount: d.foodCount,
          score: d.score,
          inputs: Array.isArray(d.inputs) ? d.inputs.slice(0, 4000) : [],
          recordedAt: new Date().toISOString(),
        };
        localStorage.setItem('sj.last_replay', JSON.stringify(replay));
        syncReplayBtn();
      } catch {
        // Ignore storage errors
      }
    }

    if (shareBar) shareBar.remove();
    const modeLabel = MODE_NAMES[d.gameMode] || d.gameMode;
    const challengeUrl = `${window.location.origin}/#reto=${encodeFriendToken(d)}`;
    shareBar = document.createElement('div');
    shareBar.className = 'post-game-share-bar';
    shareBar.setAttribute('role', 'region');
    shareBar.setAttribute('aria-label', 'Compartir reto con un amigo');

    const label = document.createElement('span');
    label.textContent = `Reta a un amigo (${modeLabel}, ${d.score} pts, marca local compartida):`;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'secondary-cta';
    copyBtn.textContent = 'Copiar enlace de reto';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(challengeUrl);
        copyBtn.textContent = '¡Enlace copiado!';
      } catch {
        window.prompt('Copia este enlace de reto:', challengeUrl);
      }
    });

    const waLink = document.createElement('a');
    waLink.className = 'secondary-cta';
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.href = `https://wa.me/?text=${encodeURIComponent(`He conseguido ${d.score} puntos en modo ${modeLabel} en Jugar Snake. ¿Puedes superar mi reto con la misma semilla? ${challengeUrl}`)}`;
    waLink.textContent = 'Enviar por WhatsApp';

    shareBar.appendChild(label);
    shareBar.appendChild(copyBtn);
    shareBar.appendChild(waLink);

    if (typeof navigator.share === 'function') {
      const nativeBtn = document.createElement('button');
      nativeBtn.type = 'button';
      nativeBtn.className = 'primary-cta';
      nativeBtn.textContent = 'Compartir';
      nativeBtn.addEventListener('click', () => {
        void navigator
          .share({
            title: 'Reto de Jugar Snake',
            text: `He conseguido ${d.score} puntos en modo ${modeLabel} en Jugar Snake.`,
            url: challengeUrl,
          })
          .catch(() => undefined);
      });
      shareBar.appendChild(nativeBtn);
    }

    const utilBar = stage.querySelector('.play-utility-bar');
    if (utilBar && utilBar.parentNode) {
      utilBar.parentNode.insertBefore(shareBar, utilBar);
    } else {
      stage.appendChild(shareBar);
    }
  });

  // Safe Service Worker update prompt (only offered outside active gameplay)
  window.addEventListener('snake:sw-update-ready', (ev) => {
    const reg = ev.detail && ev.detail.registration;
    if (!reg || !reg.waiting) return;
    const notice = document.createElement('div');
    notice.className = 'sw-update-banner';
    notice.setAttribute('role', 'status');
    const txt = document.createElement('span');
    txt.textContent = 'Hay una nueva versión lista.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'secondary-cta';
    btn.textContent = 'Actualizar ahora';
    btn.addEventListener('click', () => {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    });
    notice.appendChild(txt);
    notice.appendChild(btn);
    document.body.appendChild(notice);
  });
})();
