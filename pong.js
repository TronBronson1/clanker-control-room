(() => {
  "use strict";

  const W = 840;
  const H = 460;
  const PADDLE_W = 14;
  const PADDLE_H = 84;
  const PADDLE_SPEED = 420; // px/sec at 1x
  const BALL_R = 8;
  const BASE_BALL_SPEED = 360;

  const pg = {
    active: false,
    running: false,
    sfx: true,
    winner: null, // null | 0 | 1
    rally: 0,
    ballMult: 1.0,
    lastFrameMs: 0,
    rafId: null,
    audioCtx: null,
    keys: new Set(),
    sparks: [],
    trail: [],
    ball: { x: W / 2, y: H / 2, vx: BASE_BALL_SPEED, vy: 120 },
    paddles: [
      { y: H / 2 - PADDLE_H / 2, score: 0, cmd: 0, cmdLabel: "■ STAY", avgMs: 0, hz: 0, brainActive: false },
      { y: H / 2 - PADDLE_H / 2, score: 0, cmd: 0, cmdLabel: "■ STAY", avgMs: 0, hz: 0, brainActive: false }
    ]
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    canvas: $("pg-canvas"),
    models: [$("pg-model-0"), $("pg-model-1")],
    ctrls: [$("pg-ctrl-0"), $("pg-ctrl-1")],
    speed: $("pg-speed"),
    winScore: $("pg-win-score"),
    btnStart: $("pg-btn-start"),
    btnPause: $("pg-btn-pause"),
    btnSfx: $("pg-btn-sfx"),
    btnReset: $("pg-btn-reset"),
    huds: [$("pg-hud-0"), $("pg-hud-1")],
    hudMid: $("pg-hud-mid")
  };
  const ctx = el.canvas.getContext("2d");

  function beep(freq, dur = 0.06, type = "square", gainVal = 0.06) {
    if (!pg.sfx) return;
    try {
      if (!pg.audioCtx) pg.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = pg.audioCtx.createOscillator();
      const gain = pg.audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainVal;
      osc.connect(gain);
      gain.connect(pg.audioCtx.destination);
      osc.start();
      osc.stop(pg.audioCtx.currentTime + dur);
    } catch { }
  }

  function spawnSparks(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 190;
      pg.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.28, color });
    }
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.models[0], models, 0, "demo-fast-4b");
      api.fillModelSelect(el.models[1], models, 1, "demo-heavy-12b");
    }
  }

  function resetBall(serveDir = 1) {
    pg.ball.x = W / 2;
    pg.ball.y = H / 2;
    pg.ballMult = 1.0;
    pg.rally = 0;
    pg.trail = [];
    const angle = (Math.random() * 0.7 - 0.35);
    pg.ball.vx = Math.cos(angle) * BASE_BALL_SPEED * serveDir;
    pg.ball.vy = Math.sin(angle) * BASE_BALL_SPEED;
  }

  function resetMatch() {
    pauseMatch();
    pg.winner = null;
    pg.paddles[0].y = H / 2 - PADDLE_H / 2;
    pg.paddles[1].y = H / 2 - PADDLE_H / 2;
    pg.paddles[0].score = 0;
    pg.paddles[1].score = 0;
    pg.paddles[0].cmd = 0;
    pg.paddles[1].cmd = 0;
    pg.paddles[0].cmdLabel = "■ STAY";
    pg.paddles[1].cmdLabel = "■ STAY";
    pg.sparks = [];
    resetBall(Math.random() > 0.5 ? 1 : -1);
    updateTelemetry();
    draw();
  }

  function parseMove(text) {
    const t = String(text || "").toUpperCase();
    if (/\bUP\b/.test(t)) return { cmd: -1, label: "▲ UP" };
    if (/\bDOWN\b/.test(t)) return { cmd: 1, label: "▼ DOWN" };
    return { cmd: 0, label: "■ STAY" };
  }

  async function runPaddleBrain(side) {
    const p = pg.paddles[side];
    if (p.brainActive) return;
    p.brainActive = true;

    const api = window.ClankerAPI;
    const sideName = side === 0 ? "LEFT" : "RIGHT";

    while (pg.running && pg.active && el.ctrls[side].value === "ai" && pg.winner === null) {
      // Intuitive Y-up height: 0 = bottom, 100 = top
      const ballHeight = Math.round(((H - pg.ball.y) / H) * 100);
      const paddleHeight = Math.round(((H - (p.y + PADDLE_H / 2)) / H) * 100);

      const start = performance.now();
      let move = { cmd: 0, label: "■ STAY" };

      if (api?.isDemoMode() || !api?.isLmOnline() || !el.models[side].value) {
        const delay = side === 0 ? 55 : 90;
        await new Promise((r) => setTimeout(r, delay));
        const diff = ballHeight - paddleHeight;
        if (diff > 4) move = { cmd: -1, label: "▲ UP" };
        else if (diff < -4) move = { cmd: 1, label: "▼ DOWN" };
      } else {
        const res = await api.callChat({
          model: el.models[side].value,
          temperature: 0.0,
          maxTokens: 6,
          silent: true,
          disableThinking: true,
          messages: [
            { role: "system", content: "You play Pong. Height 0 is bottom, 100 is top. If BallHeight > PaddleHeight reply UP. If BallHeight < PaddleHeight reply DOWN. Otherwise reply STAY. Output ONLY ONE WORD: UP, DOWN, or STAY." },
            { role: "user", content: `BallHeight=${ballHeight}, PaddleHeight=${paddleHeight}. Move:` }
          ]
        });
        if (res.ok) {
          move = parseMove(res.content || res.reasoning || "");
        }
      }

      const elapsed = Math.max(1, performance.now() - start);
      p.cmd = move.cmd;
      p.cmdLabel = move.label;
      p.avgMs = p.avgMs === 0 ? elapsed : (p.avgMs * 0.7 + elapsed * 0.3);
      p.hz = 1000 / p.avgMs;
    }

    p.brainActive = false;
  }

  function updateTelemetry() {
    el.huds.forEach((hud, i) => {
      const p = pg.paddles[i];
      const msTxt = p.avgMs > 0 ? `${Math.round(p.avgMs)}ms` : "-- ms";
      const hzTxt = p.hz > 0 ? `${p.hz.toFixed(1)}Hz` : "-- Hz";
      hud.textContent = `P${i + 1}: ${p.cmdLabel} • ${msTxt} • ${hzTxt}`;
    });
    el.hudMid.textContent = `RALLY: ${pg.rally} • BALL: ${pg.ballMult.toFixed(2)}x`;
  }

  function stepPhysics(dt) {
    const speedMult = parseFloat(el.speed.value) || 1.0;
    const effDt = Math.min(0.05, dt) * speedMult;

    // Move paddles
    for (let i = 0; i < 2; i++) {
      let cmd = pg.paddles[i].cmd;
      if (el.ctrls[i].value === "human") {
        if (i === 0) {
          cmd = (pg.keys.has("KeyW") ? -1 : 0) + (pg.keys.has("KeyS") ? 1 : 0);
          pg.paddles[0].cmdLabel = cmd < 0 ? "▲ UP" : cmd > 0 ? "▼ DOWN" : "■ STAY";
        } else {
          cmd = (pg.keys.has("ArrowUp") ? -1 : 0) + (pg.keys.has("ArrowDown") ? 1 : 0);
          pg.paddles[1].cmdLabel = cmd < 0 ? "▲ UP" : cmd > 0 ? "▼ DOWN" : "■ STAY";
        }
      }
      pg.paddles[i].y = Math.max(8, Math.min(H - PADDLE_H - 8, pg.paddles[i].y + cmd * PADDLE_SPEED * effDt));
    }

    // Move ball
    pg.trail.push({ x: pg.ball.x, y: pg.ball.y });
    if (pg.trail.length > 10) pg.trail.shift();

    pg.ball.x += pg.ball.vx * effDt;
    pg.ball.y += pg.ball.vy * effDt;

    // Top/bottom bounce
    if (pg.ball.y - BALL_R <= 0) {
      pg.ball.y = BALL_R;
      pg.ball.vy = Math.abs(pg.ball.vy);
      beep(320, 0.04);
      spawnSparks(pg.ball.x, BALL_R, "#8be9fd");
    } else if (pg.ball.y + BALL_R >= H) {
      pg.ball.y = H - BALL_R;
      pg.ball.vy = -Math.abs(pg.ball.vy);
      beep(320, 0.04);
      spawnSparks(pg.ball.x, H - BALL_R, "#8be9fd");
    }

    // Left paddle collision
    const p0x = 24 + PADDLE_W;
    if (pg.ball.vx < 0 && pg.ball.x - BALL_R <= p0x && pg.ball.x + BALL_R >= 24) {
      const py = pg.paddles[0].y;
      if (pg.ball.y >= py - 6 && pg.ball.y <= py + PADDLE_H + 6) {
        const norm = ((pg.ball.y - (py + PADDLE_H / 2)) / (PADDLE_H / 2));
        const angle = norm * 0.85;
        pg.ballMult = Math.min(2.4, pg.ballMult + 0.06);
        const spd = BASE_BALL_SPEED * pg.ballMult;
        pg.ball.vx = Math.cos(angle) * spd;
        pg.ball.vy = Math.sin(angle) * spd;
        pg.ball.x = p0x + BALL_R;
        pg.rally += 1;
        beep(520, 0.05);
        spawnSparks(p0x, pg.ball.y, "#38f2ff");
      }
    }

    // Right paddle collision
    const p1x = W - 24 - PADDLE_W;
    if (pg.ball.vx > 0 && pg.ball.x + BALL_R >= p1x && pg.ball.x - BALL_R <= W - 24) {
      const py = pg.paddles[1].y;
      if (pg.ball.y >= py - 6 && pg.ball.y <= py + PADDLE_H + 6) {
        const norm = ((pg.ball.y - (py + PADDLE_H / 2)) / (PADDLE_H / 2));
        const angle = norm * 0.85;
        pg.ballMult = Math.min(2.4, pg.ballMult + 0.06);
        const spd = BASE_BALL_SPEED * pg.ballMult;
        pg.ball.vx = -Math.cos(angle) * spd;
        pg.ball.vy = Math.sin(angle) * spd;
        pg.ball.x = p1x - BALL_R;
        pg.rally += 1;
        beep(580, 0.05);
        spawnSparks(p1x, pg.ball.y, "#ffae38");
      }
    }

    // Scoring
    const winTarget = parseInt(el.winScore.value, 10) || 7;
    if (pg.ball.x < -BALL_R) {
      pg.paddles[1].score += 1;
      beep(210, 0.16, "sawtooth", 0.07);
      if (pg.paddles[1].score >= winTarget) {
        pg.winner = 1;
        pauseMatch();
      } else {
        resetBall(1);
      }
    } else if (pg.ball.x > W + BALL_R) {
      pg.paddles[0].score += 1;
      beep(210, 0.16, "sawtooth", 0.07);
      if (pg.paddles[0].score >= winTarget) {
        pg.winner = 0;
        pauseMatch();
      } else {
        resetBall(-1);
      }
    }

    // Sparks
    pg.sparks = pg.sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });
  }

  function draw() {
    ctx.fillStyle = "#04080f";
    ctx.fillRect(0, 0, W, H);

    // Center dashed line
    ctx.save();
    ctx.strokeStyle = "#1d3552";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 10);
    ctx.lineTo(W / 2, H - 10);
    ctx.stroke();
    ctx.restore();

    // Scores
    ctx.font = "bold 54px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(56, 242, 255, 0.35)";
    ctx.fillText(String(pg.paddles[0].score), W * 0.25, 68);
    ctx.fillStyle = "rgba(255, 174, 56, 0.35)";
    ctx.fillText(String(pg.paddles[1].score), W * 0.75, 68);

    // Ball trail
    pg.trail.forEach((pt, idx) => {
      const alpha = ((idx + 1) / pg.trail.length) * 0.35;
      ctx.fillStyle = `rgba(163, 230, 53, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, BALL_R * 0.85, 0, Math.PI * 2);
      ctx.fill();
    });

    // Left Paddle (Cyan)
    ctx.save();
    ctx.shadowColor = "#38f2ff";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#38f2ff";
    ctx.fillRect(24, pg.paddles[0].y, PADDLE_W, PADDLE_H);
    ctx.restore();

    // Right Paddle (Amber)
    ctx.save();
    ctx.shadowColor = "#ffae38";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffae38";
    ctx.fillRect(W - 24 - PADDLE_W, pg.paddles[1].y, PADDLE_W, PADDLE_H);
    ctx.restore();

    // Ball
    ctx.save();
    ctx.shadowColor = "#a3e635";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#d9f99d";
    ctx.beginPath();
    ctx.arc(pg.ball.x, pg.ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sparks
    pg.sparks.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / 0.28);
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;

    if (pg.winner !== null) {
      ctx.fillStyle = "rgba(4, 8, 15, 0.72)";
      ctx.fillRect(W / 2 - 210, H / 2 - 48, 420, 96);
      ctx.strokeStyle = pg.winner === 0 ? "#38f2ff" : "#ffae38";
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 210, H / 2 - 48, 420, 96);
      ctx.font = "bold 26px Consolas, monospace";
      ctx.fillStyle = pg.winner === 0 ? "#38f2ff" : "#ffae38";
      ctx.fillText(`🏆 PLAYER ${pg.winner + 1} WINS!`, W / 2, H / 2 + 8);
    }
  }

  function frameLoop(now) {
    if (!pg.running || !pg.active) return;
    const dt = (now - pg.lastFrameMs) / 1000;
    pg.lastFrameMs = now;
    stepPhysics(dt);
    updateTelemetry();
    draw();
    if (pg.running) {
      pg.rafId = requestAnimationFrame(frameLoop);
    }
  }

  function startMatch() {
    if (pg.running) return;
    if (pg.winner !== null) resetMatch();
    pg.running = true;
    el.btnStart.disabled = true;
    el.btnPause.disabled = false;
    pg.lastFrameMs = performance.now();
    if (el.ctrls[0].value === "ai") runPaddleBrain(0);
    if (el.ctrls[1].value === "ai") runPaddleBrain(1);
    pg.rafId = requestAnimationFrame(frameLoop);
  }

  function pauseMatch() {
    pg.running = false;
    el.btnStart.disabled = false;
    el.btnPause.disabled = true;
    if (pg.rafId) {
      cancelAnimationFrame(pg.rafId);
      pg.rafId = null;
    }
  }

  function bindEvents() {
    el.btnStart.addEventListener("click", startMatch);
    el.btnPause.addEventListener("click", pauseMatch);
    el.btnReset.addEventListener("click", resetMatch);
    el.btnSfx.addEventListener("click", () => {
      pg.sfx = !pg.sfx;
      el.btnSfx.textContent = pg.sfx ? "🔊 SFX: ON" : "🔇 SFX: OFF";
      el.btnSfx.classList.toggle("active", pg.sfx);
    });
    el.ctrls.forEach((sel, idx) => {
      sel.addEventListener("change", () => {
        if (pg.running && sel.value === "ai") runPaddleBrain(idx);
      });
    });

    window.addEventListener("keydown", (e) => {
      if (!pg.active) return;
      if (["ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
      pg.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => {
      pg.keys.delete(e.code);
    });
  }

  bindEvents();
  resetMatch();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.PongApp = {
    onEnter: () => {
      pg.active = true;
      populateModels(window.ClankerAPI?.getModels() || []);
      draw();
    },
    onLeave: () => {
      pg.active = false;
      pauseMatch();
    }
  };
})();
