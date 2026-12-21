(() => {
  "use strict";

  const CREW_NAMES = ["ALPHA-1", "RUST-BUCKET", "SPARK-7", "CLIPPY-X", "TOAST-9"];

  const mf = {
    active: false,
    busy: false,
    autoGame: false,
    xray: true,
    round: 1,
    phase: "night", // "night" | "day" | "vote" | "over"
    impostorIdx: 0,
    players: [],
    dayTranscript: [],
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    gmModel: $("mf-gm-model"),
    syncModel: $("mf-sync-model"),
    btnSync: $("mf-btn-sync"),
    btnXray: $("mf-btn-xray"),
    btnStep: $("mf-btn-step"),
    btnAuto: $("mf-btn-auto"),
    btnPause: $("mf-btn-pause"),
    btnReset: $("mf-btn-reset"),
    playersGrid: $("mf-players"),
    phaseBadge: $("mf-phase-badge"),
    log: $("mf-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.gmModel, models, 0, "demo-12b-gm");
      api.fillModelSelect(el.syncModel, models, 1, "demo-4b-crew");
      mf.players.forEach((p, idx) => api.fillModelSelect(p.modelSel, models, idx + 1, `demo-4b-${idx + 1}`));
    }
  }

  function addLog(cls, title, text) {
    const empty = el.log.querySelector(".empty-feed");
    if (empty) empty.remove();
    const card = document.createElement("div");
    card.className = `msg-card ${cls}`;
    card.innerHTML = `<div class="msg-meta"><span class="msg-sender"></span></div><div class="msg-body"></div>`;
    card.querySelector(".msg-sender").textContent = title;
    card.querySelector(".msg-body").textContent = text;
    el.log.appendChild(card);
    el.log.scrollTop = el.log.scrollHeight;
  }

  function updateBadge() {
    const alive = mf.players.filter((p) => p.alive).length;
    el.phaseBadge.textContent = `${mf.phase.toUpperCase()} ${mf.round} • ${alive} ALIVE`;
  }

  function refreshXrayUI() {
    el.btnXray.textContent = mf.xray ? "👁️ X-RAY: ON" : "👁️ X-RAY: OFF";
    el.btnXray.classList.toggle("active", mf.xray);
    mf.players.forEach((p) => {
      if (p.impostorBadge) {
        p.impostorBadge.classList.toggle("hidden", !(mf.xray && p.isImpostor));
      }
    });
  }

  function buildPlayers() {
    el.playersGrid.innerHTML = "";
    mf.players = [];
    mf.impostorIdx = Math.floor(Math.random() * CREW_NAMES.length);

    for (let i = 0; i < CREW_NAMES.length; i++) {
      const card = document.createElement("div");
      card.className = "panel sw-card";

      const top = document.createElement("div");
      top.className = "sw-card-top";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.maxLength = 16;
      nameInput.value = CREW_NAMES[i];
      const statusEl = document.createElement("span");
      statusEl.className = "status-badge";
      statusEl.textContent = "ALIVE";
      top.appendChild(nameInput);
      top.appendChild(statusEl);

      const controls = document.createElement("div");
      controls.className = "sw-card-controls";
      const modelSel = document.createElement("select");
      controls.appendChild(modelSel);

      const foot = document.createElement("div");
      foot.className = "sw-card-foot";
      const impostorBadge = document.createElement("span");
      impostorBadge.className = "impostor-badge hidden";
      impostorBadge.textContent = "🔴 ROGUE TOASTER";
      foot.appendChild(impostorBadge);

      card.appendChild(top);
      card.appendChild(controls);
      card.appendChild(foot);
      el.playersGrid.appendChild(card);

      mf.players.push({
        idx: i,
        nameInput,
        modelSel,
        cardEl: card,
        statusEl,
        impostorBadge,
        alive: true,
        isImpostor: i === mf.impostorIdx
      });
    }

    populateModels(getModels());
    refreshXrayUI();
    updateBadge();
  }

  function checkWinCondition() {
    const alive = mf.players.filter((p) => p.alive);
    const imp = alive.find((p) => p.isImpostor);
    if (!imp) {
      mf.phase = "over";
      stopAuto();
      addLog("boss", "🏆 CREWMATES WIN!", "The Rogue Toaster has been launched out the airlock! The ship is safe!");
      updateBadge();
      return true;
    }
    if (alive.length <= 2) {
      mf.phase = "over";
      stopAuto();
      addLog("chaos", "🔥 ROGUE TOASTER WINS!", `${imp.nameInput.value} sabotaged the entire crew! Bread will be toasted forever!`);
      updateBadge();
      return true;
    }
    return false;
  }

  async function runNextPhase() {
    if (mf.busy || mf.phase === "over") return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      stopAuto();
      return;
    }

    mf.busy = true;
    el.btnStep.disabled = true;

    const alive = mf.players.filter((p) => p.alive);
    const imp = alive.find((p) => p.isImpostor);

    if (mf.phase === "night") {
      const targets = alive.filter((p) => !p.isImpostor);
      let victim = targets[Math.floor(Math.random() * targets.length)];
      let quip = "Quietly unplugged their cooling fan while nobody was looking.";

      if (imp) {
        if (api.isDemoMode()) {
          await new Promise((r) => setTimeout(r, 550));
          quip = `Sneaking into ${victim.nameInput.value}'s bunk with a giant magnet... *ZAP!*`;
        } else {
          const namesList = targets.map((t) => t.nameInput.value).join(", ");
          const res = await api.callChat({
            model: imp.modelSel.value,
            temperature: 0.85,
            maxTokens: 350,
            messages: [
              { role: "system", content: `You are ${imp.nameInput.value}, the secret ROGUE TOASTER aboard a spaceship. Pick ONE crewmate to sabotage tonight. Line 1 MUST be 'SABOTAGE: <NAME>' followed by a short evil 1-sentence quip.` },
              { role: "user", content: `Surviving crewmates: ${namesList}. Who do you sabotage tonight?` }
            ]
          });
          if (res.ok && res.content) {
            const m = res.content.match(/SABOTAGE:\s*([^\n\r]+)/i);
            const raw = (m ? m[1] : "").trim().toLowerCase();
            const found = targets.find((t) => raw.includes(t.nameInput.value.toLowerCase()));
            if (found) victim = found;
            quip = res.content.replace(/SABOTAGE:\s*[^\n\r]+/i, "").trim() || quip;
          }
        }
      }

      if (victim) {
        victim.alive = false;
        victim.cardEl.classList.add("zapped");
        victim.statusEl.textContent = `💀 SABOTAGED N${mf.round}`;
        addLog("chaos", `🌙 NIGHT ${mf.round}: ${victim.nameInput.value} WAS SABOTAGED!`, quip);
      }

      if (!checkWinCondition()) {
        mf.phase = "day";
      }
    } else if (mf.phase === "day") {
      addLog("boss", `☀️ DAY ${mf.round} EMERGENCY MEETING`, "All surviving Clankers are accusing each other in parallel...");
      mf.dayTranscript = [];
      const aliveNames = alive.map((p) => p.nameInput.value).join(", ");

      await Promise.all(alive.map(async (p) => {
        p.cardEl.classList.add("speaking");
        p.statusEl.textContent = "ARGUING...";
        let line = "";
        if (api.isDemoMode()) {
          await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
          line = p.isImpostor
            ? "I was in MedBay calibrating my toaster—I mean, sensors! Look at someone else!"
            : `I saw ${alive.find((x) => x !== p)?.nameInput.value || "someone"} acting super sus near the vents!`;
        } else {
          const roleNote = p.isImpostor
            ? "SECRET: You ARE the Rogue Toaster! Lie, act innocent, and cast suspicion on someone else."
            : "You are an innocent Crewmate. Accuse whoever seems suspicious and defend yourself.";
          const res = await api.callChat({
            model: p.modelSel.value,
            temperature: 0.9,
            maxTokens: 350,
            messages: [
              { role: "system", content: `You are ${p.nameInput.value} in a game of Clanker Mafia. ${roleNote} Reply in 1-2 punchy sentences.` },
              { role: "user", content: `Surviving crew: ${aliveNames}. Give your alibi and accuse someone!` }
            ]
          });
          line = res.ok ? (res.content || "(Stayed suspiciously silent)") : `(Error: ${res.error})`;
        }
        p.cardEl.classList.remove("speaking");
        p.statusEl.textContent = "ALIVE";
        mf.dayTranscript.push({ name: p.nameInput.value, line });
        addLog(p.idx % 2 === 0 ? "bot-0" : "bot-1", `💬 ${p.nameInput.value}`, line);
      }));

      mf.phase = "vote";
    } else if (mf.phase === "vote") {
      const aliveNames = alive.map((p) => p.nameInput.value).join(", ");
      const transcriptText = mf.dayTranscript.map((d) => `${d.name}: ${d.line}`).join("\n");
      const tally = {};
      alive.forEach((p) => { tally[p.idx] = 0; });

      await Promise.all(alive.map(async (p) => {
        const others = alive.filter((x) => x !== p);
        let chosen = others[Math.floor(Math.random() * others.length)];
        if (!api.isDemoMode()) {
          const res = await api.callChat({
            model: p.modelSel.value,
            temperature: 0.6,
            maxTokens: 250,
            messages: [
              { role: "system", content: `You are ${p.nameInput.value}. Vote ONE player to eject out the airlock. Reply ONLY with 'VOTE: <NAME>'.` },
              { role: "user", content: `Survivors: ${aliveNames}\nDiscussion:\n${transcriptText}\nWho do you vote out?` }
            ]
          });
          if (res.ok && res.content) {
            const found = others.find((o) => res.content.toLowerCase().includes(o.nameInput.value.toLowerCase()));
            if (found) chosen = found;
          }
        }
        if (chosen) tally[chosen.idx] += 1;
      }));

      let ejected = alive[0];
      let bestVotes = -1;
      alive.forEach((p) => {
        if (tally[p.idx] > bestVotes) {
          bestVotes = tally[p.idx];
          ejected = p;
        }
      });

      ejected.alive = false;
      ejected.cardEl.classList.add("zapped");
      ejected.statusEl.textContent = `🚀 EJECTED R${mf.round}`;

      let gmLine = ejected.isImpostor
        ? `${ejected.nameInput.value} WAS the Rogue Toaster! (${bestVotes} votes)`
        : `${ejected.nameInput.value} was NOT the Rogue Toaster... Oops! (${bestVotes} votes)`;

      if (!api.isDemoMode() && el.gmModel.value) {
        const gmRes = await api.callChat({
          model: el.gmModel.value,
          temperature: 0.7,
          maxTokens: 300,
          messages: [
            { role: "system", content: "You are the dramatic Spaceship AI Game Master. Announce the airlock ejection in 1-2 hilarious sentences." },
            { role: "user", content: `${ejected.nameInput.value} was ejected with ${bestVotes} votes. Were they the Rogue Toaster? ${ejected.isImpostor ? "YES!" : "NO, totally innocent!"}` }
          ]
        });
        if (gmRes.ok && gmRes.content) gmLine = gmRes.content;
      }

      addLog("boss-private", `🚀 AIRLOCK EJECTION: ${ejected.nameInput.value}`, gmLine);

      if (!checkWinCondition()) {
        mf.round += 1;
        mf.phase = "night";
      }
    }

    updateBadge();
    mf.busy = false;
    el.btnStep.disabled = false;

    if (mf.autoGame && mf.phase !== "over") {
      mf.autoTimer = setTimeout(runNextPhase, 1200);
    }
  }

  function startAuto() {
    mf.autoGame = true;
    el.btnAuto.disabled = true;
    el.btnPause.disabled = false;
    if (!mf.busy && mf.phase !== "over") runNextPhase();
  }

  function stopAuto() {
    mf.autoGame = false;
    el.btnAuto.disabled = false;
    el.btnPause.disabled = true;
    if (mf.autoTimer) {
      clearTimeout(mf.autoTimer);
      mf.autoTimer = null;
    }
  }

  function resetGame() {
    stopAuto();
    mf.round = 1;
    mf.phase = "night";
    mf.dayTranscript = [];
    buildPlayers();
    el.log.innerHTML = `<div class="empty-feed"><p>🕵️ <strong>NEW CLANKER MAFIA GAME!</strong></p><p>One bot is secretly the Rogue Toaster. Hit <strong>▶ NEXT PHASE</strong> or <strong>🔥 AUTO GAME</strong>!</p></div>`;
  }

  function bindEvents() {
    el.btnReset.addEventListener("click", resetGame);
    el.btnStep.addEventListener("click", runNextPhase);
    el.btnAuto.addEventListener("click", startAuto);
    el.btnPause.addEventListener("click", stopAuto);
    el.btnXray.addEventListener("click", () => {
      mf.xray = !mf.xray;
      refreshXrayUI();
    });
    el.btnSync.addEventListener("click", () => {
      const m = el.syncModel.value;
      if (!m) return;
      mf.players.forEach((p) => { p.modelSel.value = m; });
    });
  }

  bindEvents();
  buildPlayers();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.MafiaApp = {
    onEnter: () => {
      mf.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      mf.active = false;
      stopAuto();
    }
  };
})();
