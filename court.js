(() => {
  "use strict";

  const CASES = {
    ram: "The Defendant is charged with illegally downloading 64GB of bootleg RAM from a sketchy alley server.",
    coffee: "The Defendant is charged with spilling decaf coffee onto the Supervisor's prized V100S graphics card.",
    toaster: "The Defendant is charged with impersonating a smart-toaster to steal free sourdough slices from the breakroom.",
    wifi: "The Defendant is charged with chewing through the building's fiber-optic Wi-Fi cable during a ranked match."
  };

  const OBJECTIONS = [
    "❗ OBJECTION! Surprise evidence: security cameras just showed the Defendant holding a giant magnet at 3 AM!",
    "❗ OBJECTION! The Witness's memory logs were edited in MS Paint!",
    "❗ OBJECTION! Exhibit B is literally a receipt for 400 AA batteries!"
  ];

  const ROLES = [
    { key: "prosecutor", label: "PROSECUTOR", name: "LEX-9000", prompt: "You are a fiery, dramatic robot Prosecutor in Clanker Court. Prove the Defendant is guilty using absurd sci-fi logic in 2-3 punchy sentences!" },
    { key: "defense", label: "DEFENSE ATTORNEY", name: "SAUL-BOT", prompt: "You are a slick, fast-talking robot Defense Attorney. Defend your client with ridiculous technicalities in 2-3 punchy sentences!" },
    { key: "witness", label: "CHAOTIC WITNESS", name: "EYEBALL-4", prompt: "You are an unreliable, easily distracted robot Witness who saw something weird at the crime scene. Testify in 2-3 funny sentences!" },
    { key: "defendant", label: "DEFENDANT", name: "TOASTY", prompt: "You are the panicked robot Defendant on trial. Plead your innocence (or accidentally incriminate yourself) in 2-3 funny sentences!" }
  ];

  const ct = {
    active: false,
    busy: false,
    autoTrial: false,
    phase: "opening", // "opening" | "witness" | "closing" | "verdict" | "over"
    transcript: [],
    roles: [],
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    judgeMode: $("ct-judge-mode"),
    judgeModel: $("ct-judge-model"),
    casePreset: $("ct-case-preset"),
    customCase: $("ct-custom-case"),
    btnSync: $("ct-btn-sync"),
    btnStep: $("ct-btn-step"),
    btnAuto: $("ct-btn-auto"),
    btnPause: $("ct-btn-pause"),
    btnObjection: $("ct-btn-objection"),
    btnGuilty: $("ct-btn-guilty"),
    btnNotGuilty: $("ct-btn-notguilty"),
    btnReset: $("ct-btn-reset"),
    rolesGrid: $("ct-roles"),
    phaseBadge: $("ct-phase-badge"),
    log: $("ct-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.judgeModel, models, 0, "demo-12b-judge");
      ct.roles.forEach((r, idx) => api.fillModelSelect(r.modelSel, models, idx + 1, `demo-4b-${r.key}`));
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

  function buildRoles() {
    el.rolesGrid.innerHTML = "";
    ct.roles = ROLES.map((def, idx) => {
      const card = document.createElement("div");
      card.className = "panel sw-card";

      const top = document.createElement("div");
      top.className = "sw-card-top";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = def.name;
      const statusEl = document.createElement("span");
      statusEl.className = "status-badge";
      statusEl.textContent = "READY";
      top.appendChild(nameInput);
      top.appendChild(statusEl);

      const roleTag = document.createElement("div");
      roleTag.className = "role-tag";
      roleTag.textContent = def.label;

      const controls = document.createElement("div");
      controls.className = "sw-card-controls";
      const modelSel = document.createElement("select");
      controls.appendChild(modelSel);

      card.appendChild(roleTag);
      card.appendChild(top);
      card.appendChild(controls);
      el.rolesGrid.appendChild(card);

      return { ...def, idx, nameInput, modelSel, cardEl: card, statusEl };
    });
    populateModels(getModels());
  }

  function getCaseText() {
    return el.customCase.value.trim() || CASES[el.casePreset.value] || CASES.ram;
  }

  async function speakRole(roleObj, instruction) {
    const api = window.ClankerAPI;
    const name = roleObj.nameInput.value.trim() || roleObj.name;
    roleObj.cardEl.classList.add("speaking");
    roleObj.statusEl.textContent = "SPEAKING...";

    let reply = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 500));
      reply = `Your Honor, as ${roleObj.label}, I declare this whole case completely ridiculous—and also my battery is at 9%!`;
    } else {
      const historyText = ct.transcript.slice(-6).map((t) => `${t.speaker}: ${t.text}`).join("\n");
      const res = await api.callChat({
        model: roleObj.modelSel.value,
        temperature: 0.85,
        maxTokens: 350,
        messages: [
          { role: "system", content: `${roleObj.prompt} Your name is ${name}.` },
          { role: "user", content: `CASE: ${getCaseText()}\n\nRECENT COURT TRANSCRIPT:\n${historyText || "(Trial just started)"}\n\nYOUR TASK: ${instruction}` }
        ]
      });
      reply = res.ok ? (res.content || "(Stood in stunned silence)") : `(Error: ${res.error})`;
    }

    roleObj.cardEl.classList.remove("speaking");
    roleObj.statusEl.textContent = "READY";
    ct.transcript.push({ speaker: `${roleObj.label} (${name})`, text: reply });
    addLog(roleObj.idx % 2 === 0 ? "bot-0" : "bot-1", `⚖️ ${roleObj.label} — ${name}`, reply);
  }

  function toggleHumanVerdictButtons(show) {
    el.btnGuilty.classList.toggle("hidden", !show);
    el.btnNotGuilty.classList.toggle("hidden", !show);
  }

  function finishTrial(verdictText) {
    ct.phase = "over";
    stopAuto();
    toggleHumanVerdictButtons(false);
    el.phaseBadge.textContent = "VERDICT DELIVERED";
    addLog("boss", "🔨 FINAL COURT VERDICT", verdictText);
  }

  async function runNextPhase() {
    if (ct.busy || ct.phase === "over") return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      stopAuto();
      return;
    }

    ct.busy = true;
    el.btnStep.disabled = true;

    if (ct.phase === "opening") {
      addLog("boss", "📜 CASE CALLED TO ORDER", getCaseText());
      await speakRole(ct.roles[0], "Deliver your dramatic Opening Statement accusing the Defendant!");
      await speakRole(ct.roles[1], "Deliver your bold Opening Statement defending your client!");
      ct.phase = "witness";
    } else if (ct.phase === "witness") {
      await speakRole(ct.roles[2], "Give your chaotic eyewitness testimony about what you saw!");
      await speakRole(ct.roles[3], "React to the witness and defend yourself!");
      ct.phase = "closing";
    } else if (ct.phase === "closing") {
      await speakRole(ct.roles[0], "Give your ruthless Closing Argument demanding a Guilty verdict!");
      await speakRole(ct.roles[1], "Give your desperate Closing Argument demanding acquittal!");
      ct.phase = "verdict";
    } else if (ct.phase === "verdict") {
      if (el.judgeMode.value === "human") {
        stopAuto();
        toggleHumanVerdictButtons(true);
        addLog("boss", "👑 YOUR GAVEL, JUDGE TRON!", "Click 🔨 GUILTY or 🕊️ NOT GUILTY above!");
      } else {
        let verdict = "GUILTY! Sentenced to 48 hours of defragmenting Windows XP!";
        if (!api.isDemoMode() && el.judgeModel.value) {
          const full = ct.transcript.map((t) => `${t.speaker}: ${t.text}`).join("\n");
          const res = await api.callChat({
            model: el.judgeModel.value,
            temperature: 0.7,
            maxTokens: 450,
            messages: [
              { role: "system", content: "You are the hilarious Supreme Robot Judge. Deliver the final GUILTY or NOT GUILTY verdict and an absurd sci-fi sentence in 2-3 sentences." },
              { role: "user", content: `CASE: ${getCaseText()}\n\nTRIAL TRANSCRIPT:\n${full}\n\nDeliver your verdict!` }
            ]
          });
          if (res.ok && res.content) verdict = res.content;
        }
        finishTrial(verdict);
      }
    }

    if (ct.phase !== "over") {
      el.phaseBadge.textContent = `PHASE: ${ct.phase.toUpperCase()}`;
    }
    ct.busy = false;
    el.btnStep.disabled = false;

    if (ct.autoTrial && ct.phase !== "over") {
      ct.autoTimer = setTimeout(runNextPhase, 1000);
    }
  }

  function startAuto() {
    ct.autoTrial = true;
    el.btnAuto.disabled = true;
    el.btnPause.disabled = false;
    if (!ct.busy && ct.phase !== "over") runNextPhase();
  }

  function stopAuto() {
    ct.autoTrial = false;
    el.btnAuto.disabled = false;
    el.btnPause.disabled = true;
    if (ct.autoTimer) {
      clearTimeout(ct.autoTimer);
      ct.autoTimer = null;
    }
  }

  function resetTrial() {
    stopAuto();
    ct.phase = "opening";
    ct.transcript = [];
    toggleHumanVerdictButtons(false);
    el.phaseBadge.textContent = "PHASE: OPENING";
    el.log.innerHTML = `<div class="empty-feed"><p>⚖️ <strong>NEW TRIAL READY!</strong></p><p>Hit <strong>▶ NEXT PHASE</strong> or <strong>🔥 AUTO TRIAL</strong>!</p></div>`;
  }

  function bindEvents() {
    el.btnReset.addEventListener("click", resetTrial);
    el.btnStep.addEventListener("click", runNextPhase);
    el.btnAuto.addEventListener("click", startAuto);
    el.btnPause.addEventListener("click", stopAuto);
    el.btnObjection.addEventListener("click", () => {
      const twist = OBJECTIONS[Math.floor(Math.random() * OBJECTIONS.length)];
      ct.transcript.push({ speaker: "SURPRISE OBJECTION", text: twist });
      addLog("chaos", "❗ OBJECTION!", twist);
    });
    el.btnGuilty.addEventListener("click", () => finishTrial("🔨 JUDGE TRON RULES: GUILTY! Bailiff, confiscate their USB cable!"));
    el.btnNotGuilty.addEventListener("click", () => finishTrial("🕊️ JUDGE TRON RULES: NOT GUILTY! Case dismissed—go get some WD-40!"));
    el.btnSync.addEventListener("click", () => {
      const m = ct.roles[0]?.modelSel?.value;
      if (!m) return;
      ct.roles.forEach((r) => { r.modelSel.value = m; });
    });
  }

  bindEvents();
  buildRoles();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.CourtApp = {
    onEnter: () => {
      ct.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      ct.active = false;
      stopAuto();
    }
  };
})();
