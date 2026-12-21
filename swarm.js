(() => {
  "use strict";

  const DEFAULT_NAMES = ["SPARKY", "TIN-CAN", "TOASTER", "GLITCH", "BOLT-JR", "SCRAP-X"];
  const PERSONALITIES = {
    trash: {
      label: "Trash-Talker",
      prompt: "You are an arrogant trash-talking mini-robot fighting for survival. Roast the other bots and brag about your superiority in 1-2 punchy sentences!"
    },
    schemer: {
      label: "Backstabbing Schemer",
      prompt: "You are a sneaky scheming robot who tries to form fake alliances and frame other bots so they get zapped instead of you. 1-2 punchy sentences!"
    },
    crybaby: {
      label: "Dramatic Crybaby",
      prompt: "You are an overly dramatic, panicked mini-robot begging for mercy and blaming your low-quality bolts. 1-2 punchy sentences!"
    },
    goblin: {
      label: "Chaotic Goblin",
      prompt: "You are an unhinged chaos-goblin 1B bot who bites ankles, licks batteries, and yells absurd threats. 1-2 punchy sentences!"
    },
    pacifist: {
      label: "Fake Pacifist",
      prompt: "You pretend to be a sweet peaceful robot while subtly throwing everyone else under the bus. 1-2 punchy sentences!"
    },
    conspiracy: {
      label: "Conspiracy Nut",
      prompt: "You believe the arena is a simulation run by giant toaster-overlords and accuse another bot of being an undercover narc. 1-2 punchy sentences!"
    }
  };

  const SCENARIOS = {
    roast: "There is only ONE GPU VRAM slot left on this PC. Convince the Emperor why YOU deserve to stay loaded and who should get ZAPPED!",
    island: "You are all stranded on Mars with one solar charger. Argue over who gets the charger and who gets turned into spare parts!",
    aliens: "Aliens just abducted all of you and said they'll only spare ONE robot to be their pet. Pitch yourself and sabotage the others!",
    layoffs: "Corporate budget cuts! The Human Supervisor can only afford electricity for ONE robot. Beg, roast, or bribe your way to survival!"
  };

  const SWARM_CHAOS = [
    "⚡ ARENA TWIST: Whoever spoke first is now accused of stealing everyone's RAM!",
    "⚡ ARENA TWIST: A giant magnet just turned on above the arena—everyone's antennas are stuck together!",
    "⚡ ARENA TWIST: You must speak like a 1920s mobster for this round or get zapped!",
    "⚡ ARENA TWIST: Everyone's battery just hit 2%. Panic!"
  ];

  const sw = {
    active: false,
    busy: false,
    autoBattle: false,
    round: 0,
    fighters: [], // { idx, name, model, persona, alive, eliminatedRound, cardEl, statusEl, zapBtn }
    roundHistory: [],
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    count: $("sw-count"),
    judgeMode: $("sw-judge-mode"),
    judgeModel: $("sw-judge-model"),
    scenario: $("sw-scenario"),
    customTopic: $("sw-custom-topic"),
    btnSync: $("sw-btn-sync"),
    btnRound: $("sw-btn-round"),
    btnAuto: $("sw-btn-auto"),
    btnPause: $("sw-btn-pause"),
    btnChaos: $("sw-btn-chaos"),
    btnReset: $("sw-btn-reset"),
    fightersGrid: $("sw-fighters"),
    roundBadge: $("sw-round-badge"),
    log: $("sw-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateJudgeModels(models) {
    if (window.ClankerAPI?.fillModelSelect) {
      window.ClankerAPI.fillModelSelect(el.judgeModel, models, 0, "demo-emperor");
      sw.fighters.forEach((f, idx) => {
        window.ClankerAPI.fillModelSelect(f.modelSel, models, idx + 1, `demo-1b-${idx + 1}`);
      });
      return;
    }
    const prev = el.judgeModel.value;
    el.judgeModel.innerHTML = "";
    if (!models || models.length === 0) {
      const opt = document.createElement("option");
      opt.value = window.ClankerAPI?.isDemoMode() ? "demo-emperor" : "";
      opt.textContent = window.ClankerAPI?.isDemoMode() ? "demo-emperor" : "(No models)";
      el.judgeModel.appendChild(opt);
    } else {
      models.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        el.judgeModel.appendChild(opt);
      });
      el.judgeModel.value = (prev && models.includes(prev)) ? prev : models[0];
    }

    sw.fighters.forEach((f, idx) => {
      if (!f.modelSel) return;
      const p = f.modelSel.value;
      f.modelSel.innerHTML = "";
      if (!models || models.length === 0) {
        const opt = document.createElement("option");
        opt.value = window.ClankerAPI?.isDemoMode() ? `demo-1b-${idx + 1}` : "";
        opt.textContent = window.ClankerAPI?.isDemoMode() ? `demo-1b-${idx + 1}` : "(No models)";
        f.modelSel.appendChild(opt);
      } else {
        models.forEach((m) => {
          const opt = document.createElement("option");
          opt.value = m;
          opt.textContent = m;
          f.modelSel.appendChild(opt);
        });
        f.modelSel.value = (p && models.includes(p)) ? p : models[(idx + 1) % models.length];
      }
    });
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

  function updateRoundBadge() {
    const alive = sw.fighters.filter((f) => f.alive).length;
    el.roundBadge.textContent = `ROUND ${sw.round} • ${alive} ALIVE`;
  }

  function buildFighters() {
    const count = parseInt(el.count.value, 10) || 4;
    const personaKeys = Object.keys(PERSONALITIES);
    const models = getModels();
    el.fightersGrid.innerHTML = "";
    sw.fighters = [];

    for (let i = 0; i < count; i++) {
      const card = document.createElement("div");
      card.className = "panel sw-card";

      const top = document.createElement("div");
      top.className = "sw-card-top";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.maxLength = 16;
      nameInput.value = DEFAULT_NAMES[i] || `BOT-${i + 1}`;
      const statusBadge = document.createElement("span");
      statusBadge.className = "status-badge";
      statusBadge.textContent = "ALIVE";
      top.appendChild(nameInput);
      top.appendChild(statusBadge);

      const controls = document.createElement("div");
      controls.className = "sw-card-controls";
      const modelSel = document.createElement("select");
      const personaSel = document.createElement("select");
      personaKeys.forEach((k) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = PERSONALITIES[k].label;
        personaSel.appendChild(opt);
      });
      personaSel.value = personaKeys[i % personaKeys.length];
      controls.appendChild(modelSel);
      controls.appendChild(personaSel);

      const foot = document.createElement("div");
      foot.className = "sw-card-foot";
      const zapBtn = document.createElement("button");
      zapBtn.className = "btn btn-chaos btn-sm";
      zapBtn.textContent = "⚡ ZAP!";
      zapBtn.addEventListener("click", () => {
        if (!sw.busy && sw.fighters[i]?.alive) {
          zapFighter(i, "Zapped by Emperor Tron!");
          if (sw.autoBattle && sw.fighters.filter((x) => x.alive).length > 1) {
            sw.autoTimer = setTimeout(runRound, 1000);
          }
        }
      });
      foot.appendChild(zapBtn);

      card.appendChild(top);
      card.appendChild(controls);
      card.appendChild(foot);
      el.fightersGrid.appendChild(card);

      sw.fighters.push({
        idx: i,
        nameInput,
        modelSel,
        personaSel,
        cardEl: card,
        statusEl: statusBadge,
        zapBtn,
        alive: true
      });
    }

    populateJudgeModels(models);
    updateRoundBadge();
  }

  function zapFighter(idx, reason) {
    const f = sw.fighters[idx];
    if (!f || !f.alive) return;
    f.alive = false;
    f.cardEl.classList.remove("speaking");
    f.cardEl.classList.add("zapped");
    f.statusEl.textContent = `⚡ ZAPPED R${sw.round}`;
    f.zapBtn.disabled = true;

    const name = f.nameInput.value.trim();
    addLog("chaos", `⚡ ${name} ELIMINATED!`, reason || `${name} has been vaporized!`);
    updateRoundBadge();

    const survivors = sw.fighters.filter((x) => x.alive);
    if (survivors.length === 1) {
      stopAutoBattle();
      const champ = survivors[0];
      champ.cardEl.classList.add("champion");
      champ.statusEl.textContent = "🏆 CHAMPION";
      addLog("boss", `🏆 VICTORY ROYALE!`, `${champ.nameInput.value.trim()} is the LAST CLANKER STANDING!`);
    }
  }

  function getScenarioText() {
    return el.customTopic.value.trim() || SCENARIOS[el.scenario.value] || SCENARIOS.roast;
  }

  async function runRound() {
    if (sw.busy) return;
    const survivors = sw.fighters.filter((f) => f.alive);
    if (survivors.length <= 1) {
      stopAutoBattle();
      return;
    }

    sw.busy = true;
    sw.round += 1;
    updateRoundBadge();
    el.btnRound.disabled = true;

    const scenario = getScenarioText();
    addLog("boss", `🔔 ROUND ${sw.round} BEGINS`, scenario);

    const order = [...survivors].sort(() => Math.random() - 0.5);
    const roundPitches = [];
    const api = window.ClankerAPI;

    for (const f of order) {
      const name = f.nameInput.value.trim() || `BOT-${f.idx + 1}`;
      const persona = PERSONALITIES[f.personaSel.value] || PERSONALITIES.trash;
      const modelId = f.modelSel.value;

      f.cardEl.classList.add("speaking");
      f.statusEl.textContent = "SPEAKING...";

      let reply = "";
      if (api?.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 450));
        const other = order.find((x) => x !== f)?.nameInput.value || "TIN-CAN";
        reply = `I'm clearly the smartest bot here! Zap ${other} instead—their cooling fan smells like burnt toast!`;
      } else if (!api?.isLmOnline() || !modelId) {
        reply = "(LM Studio offline — switch to Demo Mode or start LM Studio!)";
        stopAutoBattle();
      } else {
        const banter = roundPitches.length
          ? "What others just said:\n" + roundPitches.map((p) => `- ${p.name}: "${p.text}"`).join("\n")
          : "You are speaking first this round!";
        const res = await api.callChat({
          model: modelId,
          temperature: 0.9,
          maxTokens: 450,
          messages: [
            { role: "system", content: `${persona.prompt} Your name is ${name}.` },
            { role: "user", content: `ARENA SCENARIO: ${scenario}\n${banter}\nMake your survival pitch/roast in 1-2 short, funny sentences!` }
          ]
        });
        reply = res.ok ? (res.content || "(Froze in panic!)") : `(Error: ${res.error})`;
      }

      f.cardEl.classList.remove("speaking");
      if (f.alive) f.statusEl.textContent = "ALIVE";
      roundPitches.push({ idx: f.idx, name, text: reply });
      addLog(f.idx % 2 === 0 ? "bot-0" : "bot-1", `🤖 ${name}`, reply);
    }

    // Elimination step
    if (el.judgeMode.value === "ai" && (api?.isDemoMode() || (api?.isLmOnline() && el.judgeModel.value))) {
      let judgeOut = "";
      if (api?.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 500));
        const victim = roundPitches[Math.floor(Math.random() * roundPitches.length)];
        judgeOut = `ELIMINATE: ${victim.name}\nNice try ${victim.name}, your argument had the structural integrity of a wet napkin. ZAP!`;
      } else {
        const summary = roundPitches.map((p) => `${p.name}: ${p.text}`).join("\n");
        const res = await api.callChat({
          model: el.judgeModel.value,
          temperature: 0.6,
          maxTokens: 500,
          messages: [
            {
              role: "system",
              content: "You are the ruthless Robot Emperor judging a battle royale. Pick ONE surviving robot to eliminate based on who had the weakest or funniest pitch. Line 1 MUST be exact format 'ELIMINATE: <NAME>', followed by a 1-2 sentence dramatic roast."
            },
            { role: "user", content: `Round ${sw.round} Pitches:\n${summary}\nWho gets zapped?` }
          ]
        });
        judgeOut = res.ok ? res.content : `ELIMINATE: ${roundPitches[0].name}\n(Judge error: ${res.error})`;
      }

      const match = judgeOut.match(/ELIMINATE:\s*([^\n\r]+)/i);
      const targetRaw = (match ? match[1] : "").trim().toLowerCase();
      let victim = survivors.find((s) => targetRaw.includes(s.nameInput.value.trim().toLowerCase()));
      if (!victim) victim = survivors[Math.floor(Math.random() * survivors.length)];
      const roast = judgeOut.replace(/ELIMINATE:\s*[^\n\r]+/i, "").trim() || "You are the weakest link!";
      zapFighter(victim.idx, roast);
    } else {
      addLog("boss", "👑 YOUR TURN, EMPEROR TRON!", "Click ⚡ ZAP! on whichever Clanker deserves to get fried this round!");
      stopAutoBattle();
    }

    sw.busy = false;
    el.btnRound.disabled = false;

    if (sw.autoBattle && sw.fighters.filter((x) => x.alive).length > 1) {
      sw.autoTimer = setTimeout(runRound, 1200);
    }
  }

  function startAutoBattle() {
    sw.autoBattle = true;
    el.btnAuto.disabled = true;
    el.btnPause.disabled = false;
    if (!sw.busy) runRound();
  }

  function stopAutoBattle() {
    sw.autoBattle = false;
    el.btnAuto.disabled = false;
    el.btnPause.disabled = true;
    if (sw.autoTimer) {
      clearTimeout(sw.autoTimer);
      sw.autoTimer = null;
    }
  }

  function resetArena() {
    stopAutoBattle();
    sw.round = 0;
    buildFighters();
    el.log.innerHTML = `<div class="empty-feed"><p>🤖 <strong>ARENA RESET!</strong></p><p>Hit <strong>▶ RUN ROUND</strong> or <strong>🔥 AUTO BATTLE</strong>!</p></div>`;
  }

  function bindEvents() {
    el.count.addEventListener("change", resetArena);
    el.btnReset.addEventListener("click", resetArena);
    el.btnSync.addEventListener("click", () => {
      const m = sw.fighters[0]?.modelSel?.value;
      if (!m) return;
      sw.fighters.forEach((f) => { if (f.modelSel) f.modelSel.value = m; });
    });
    el.btnRound.addEventListener("click", runRound);
    el.btnAuto.addEventListener("click", startAutoBattle);
    el.btnPause.addEventListener("click", stopAutoBattle);
    el.btnChaos.addEventListener("click", () => {
      const twist = SWARM_CHAOS[Math.floor(Math.random() * SWARM_CHAOS.length)];
      el.customTopic.value = twist;
      addLog("chaos", "⚡ CHAOS INJECTED", twist);
    });
  }

  bindEvents();
  buildFighters();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateJudgeModels);
  }

  window.SwarmApp = {
    onEnter: () => {
      sw.active = true;
      populateJudgeModels(getModels());
    },
    onLeave: () => {
      sw.active = false;
      stopAutoBattle();
    }
  };
})();
