(() => {
  "use strict";

  const SPECIALISTS = [
    { key: "chaos", label: "🔥 CHAOS DESIGNER", name: "BLITZ-4B", prompt: "You are a wild, unhinged Chaos Game Designer. Pitch the funniest, most explosive, screen-filling mechanics possible in 3-4 punchy sentences." },
    { key: "lore", label: "📜 LORE & STORY NERD", name: "SCROLL-4B", prompt: "You are an obsessive Sci-Fi Lore Nerd. Pitch a memorable name, backstory, and funny flavor text / dialogue lines in 3-4 punchy sentences." },
    { key: "math", label: "⚖️ BALANCE MATH BOT", name: "CALC-4B", prompt: "You are a nerdy Game Balance Designer. Pitch concrete numbers (HP, cooldowns, phase triggers, or synergy rules) that make it fair yet juicy in 3-4 punchy sentences." },
    { key: "vibe", label: "🎨 ART & VIBE DIRECTOR", name: "NEON-4B", prompt: "You are a flashy Art & Sound Director. Pitch the visual look, neon/particle effects, and hilarious sound effects in 3-4 punchy sentences." }
  ];

  const wr = {
    active: false,
    busy: false,
    lastFinalPitch: "",
    specialists: []
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    dirModel: $("wr-dir-model"),
    btnSync: $("wr-btn-sync"),
    parallel: $("wr-parallel"),
    brief: $("wr-brief"),
    btnRun: $("wr-btn-run"),
    btnCopy: $("wr-btn-copy"),
    btnClear: $("wr-btn-clear"),
    grid: $("wr-specialists"),
    statusBadge: $("wr-status-badge"),
    log: $("wr-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.dirModel, models, 0, "demo-12b-director");
      wr.specialists.forEach((s, idx) => api.fillModelSelect(s.modelSel, models, idx + 1, `demo-4b-${s.key}`));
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

  function buildSpecialists() {
    el.grid.innerHTML = "";
    wr.specialists = SPECIALISTS.map((def, idx) => {
      const card = document.createElement("div");
      card.className = "panel sw-card";

      const roleTag = document.createElement("div");
      roleTag.className = "role-tag";
      roleTag.textContent = def.label;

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

      const controls = document.createElement("div");
      controls.className = "sw-card-controls";
      const modelSel = document.createElement("select");
      controls.appendChild(modelSel);

      card.appendChild(roleTag);
      card.appendChild(top);
      card.appendChild(controls);
      el.grid.appendChild(card);

      return { ...def, idx, nameInput, modelSel, cardEl: card, statusEl };
    });
    populateModels(getModels());
  }

  async function runSpecialist(s, brief) {
    const api = window.ClankerAPI;
    const name = s.nameInput.value.trim() || s.name;
    s.cardEl.classList.add("speaking");
    s.statusEl.textContent = "PITCHING...";

    let pitch = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 400));
      pitch = `[${s.label}] For "${brief.slice(0, 40)}...", what if it shoots bouncing laser toasters every 3 seconds and yells "BONK!"?`;
    } else {
      const res = await api.callChat({
        model: s.modelSel.value,
        temperature: 0.9,
        maxTokens: 450,
        messages: [
          { role: "system", content: `${s.prompt} Your name is ${name}.` },
          { role: "user", content: `CREATIVE BRIEF: ${brief}\nGive your specialist pitch now!` }
        ]
      });
      pitch = res.ok ? (res.content || "(Blanked out)") : `(Error: ${res.error})`;
    }

    s.cardEl.classList.remove("speaking");
    s.statusEl.textContent = "DONE";
    addLog(s.idx % 2 === 0 ? "bot-0" : "bot-1", `${s.label} (${name})`, pitch);
    return { label: s.label, name, pitch };
  }

  async function runPitchSession() {
    if (wr.busy) return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      return;
    }

    const brief = el.brief.value.trim() || "Design a chaotic new boss fight!";
    wr.busy = true;
    wr.lastFinalPitch = "";
    el.btnRun.disabled = true;
    el.statusBadge.textContent = el.parallel.checked ? "PARALLEL PITCHING..." : "PITCHING...";
    addLog("boss", "🎬 CREATIVE BRIEF", brief);

    let pitches = [];
    if (el.parallel.checked) {
      pitches = await Promise.all(wr.specialists.map((s) => runSpecialist(s, brief)));
    } else {
      for (const s of wr.specialists) {
        pitches.push(await runSpecialist(s, brief));
      }
    }

    el.statusBadge.textContent = "12B DIRECTOR SYNTHESIZING...";
    let finalDoc = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      finalDoc = `GREENLIT CONCEPT: "Lord Toasterus, Scourge of the Breakroom"\n- Combines Blitz's bouncing laser toasters with Calc's 3-second cooldown.\n- Drops a Mythic Relic: "Overclocked Butter Knife" (+25% fire rate).`;
    } else {
      const combined = pitches.map((p) => `### ${p.label} (${p.name})\n${p.pitch}`).join("\n\n");
      const res = await api.callChat({
        model: el.dirModel.value,
        temperature: 0.7,
        maxTokens: 1200,
        messages: [
          { role: "system", content: "You are the 12B Lead Creative Director. Roast the wildest parts of your 4B writers' pitches in 1-2 funny lines, then combine the best ideas into a crisp, cohesive, ready-to-build 'GREENLIT FINAL DESIGN' with bullet points." },
          { role: "user", content: `BRIEF: ${brief}\n\nWRITER PITCHES:\n${combined}\n\nSynthesize the final greenlit pitch!` }
        ]
      });
      finalDoc = res.ok ? (res.content || "(Director walked out)") : `(Error: ${res.error})`;
    }

    wr.lastFinalPitch = finalDoc;
    addLog("qa-report", "🎬 GREENLIT FINAL DESIGN (12B DIRECTOR)", finalDoc);
    el.statusBadge.textContent = "GREENLIT!";
    wr.busy = false;
    el.btnRun.disabled = false;
  }

  function bindEvents() {
    document.querySelectorAll(".wr-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.brief.value = chip.getAttribute("data-brief") || "";
      });
    });
    el.btnRun.addEventListener("click", runPitchSession);
    el.btnClear.addEventListener("click", () => {
      wr.lastFinalPitch = "";
      el.statusBadge.textContent = "READY";
      el.log.innerHTML = `<div class="empty-feed"><p>🎬 <strong>WRITERS' ROOM CLEARED!</strong></p></div>`;
    });
    el.btnCopy.addEventListener("click", async () => {
      if (!wr.lastFinalPitch) return;
      try {
        await navigator.clipboard.writeText(wr.lastFinalPitch);
        const prev = el.btnCopy.textContent;
        el.btnCopy.textContent = "✓ COPIED!";
        setTimeout(() => { el.btnCopy.textContent = prev; }, 1400);
      } catch { }
    });
    el.btnSync.addEventListener("click", () => {
      const m = wr.specialists[0]?.modelSel?.value;
      if (!m) return;
      wr.specialists.forEach((s) => { s.modelSel.value = m; });
    });
  }

  bindEvents();
  buildSpecialists();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.WritersApp = {
    onEnter: () => {
      wr.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      wr.active = false;
    }
  };
})();
