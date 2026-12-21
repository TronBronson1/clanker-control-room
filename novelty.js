(() => {
  "use strict";

  const DOMAINS = {
    book: "an original, never-been-done-before Novel / Book concept (world, protagonist, central paradox)",
    game: "a completely original Video Game concept (core loop, weird twist, player fantasy)",
    mechanic: "a brand-new Game Mechanic (how it works, skill ceiling, emergent chaos)",
    gov: "a bizarre yet surprisingly functional New Form of Government (how leaders are chosen, how laws work, checks & balances)",
    custom: "a wildly original invention or concept"
  };

  const COLLISIONS = [
    "Deep-sea bioluminescence + 1970s DMV bureaucracy",
    "Money evaporates if you don't spend it within 6 hours",
    "Gravity flips upside down every 12 minutes",
    "Every law must be sung as a duet to take effect",
    "Memories can be traded at pawn shops like used guitars",
    "A world where plants are the apex predators and humans are pollinators",
    "Every boss fight is also a live cooking show",
    "Citizens vote by donating their own sleep hours",
    "Physics only works when someone is looking at it",
    "A society run entirely by retired vending machines",
    "Time flows backward on Tuesdays",
    "Weapons level up only when you miss on purpose",
    "Your shadow has its own inventory and steals from you",
    "Diplomacy conducted exclusively through competitive Tetris"
  ];

  const DESKS = [
    { key: "ideatorA", label: "🌀 WILD IDEATOR A", defIdx: 0 },
    { key: "ideatorB", label: "🧬 CROSS-DOMAIN BLENDER B", defIdx: 1 },
    { key: "critic", label: "🔥 CLICHÉ KILLER CRITIC", defIdx: 2 },
    { key: "architect", label: "✨ EVOLUTION ARCHITECT", defIdx: 0 }
  ];

  const nv = {
    active: false,
    busy: false,
    generation: 0,
    currentDossier: "",
    historyMd: [],
    desks: []
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    domain: $("nv-domain"),
    temp: $("nv-temp"),
    btnSync: $("nv-btn-sync"),
    btnCollide: $("nv-btn-collide"),
    seed: $("nv-seed"),
    btnRun: $("nv-btn-run"),
    btnEvolve: $("nv-btn-evolve"),
    btnExport: $("nv-btn-export"),
    btnCopy: $("nv-btn-copy"),
    btnClear: $("nv-btn-clear"),
    teamGrid: $("nv-team"),
    genBadge: $("nv-gen-badge"),
    log: $("nv-log"),
    mutateForm: $("nv-mutate-form"),
    mutateInput: $("nv-mutate-input"),
    btnMutate: $("nv-btn-mutate")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      nv.desks.forEach((d) => api.fillModelSelect(d.modelSel, models, d.defIdx, `demo-${d.key}`));
    }
  }

  function buildDesks() {
    el.teamGrid.innerHTML = "";
    nv.desks = DESKS.map((def) => {
      const card = document.createElement("div");
      card.className = "panel st-desk";
      const top = document.createElement("div");
      top.className = "sw-card-top";
      const title = document.createElement("span");
      title.className = "role-tag";
      title.textContent = def.label;
      const statusEl = document.createElement("span");
      statusEl.className = "status-badge";
      statusEl.textContent = "IDLE";
      top.appendChild(title);
      top.appendChild(statusEl);
      const modelSel = document.createElement("select");
      card.appendChild(top);
      card.appendChild(modelSel);
      el.teamGrid.appendChild(card);
      return { ...def, cardEl: card, statusEl, modelSel };
    });
    populateModels(getModels());
  }

  function setDeskState(idx, mode, label) {
    const d = nv.desks[idx];
    if (!d) return;
    d.cardEl.classList.remove("working", "done", "fix-needed");
    if (mode) d.cardEl.classList.add(mode);
    d.statusEl.textContent = label || "IDLE";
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

  function setBusy(flag) {
    nv.busy = flag;
    el.btnRun.disabled = flag;
    el.btnEvolve.disabled = flag || nv.generation === 0;
    el.btnMutate.disabled = flag || nv.generation === 0;
  }

  async function runBrainstorm(isEvolution = false, customMutation = "") {
    if (nv.busy) return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      return;
    }

    if (!isEvolution) {
      nv.generation = 0;
      nv.currentDossier = "";
      nv.historyMd = [];
    }

    nv.generation += 1;
    const gen = nv.generation;
    const domainDesc = DOMAINS[el.domain.value] || DOMAINS.custom;
    const temp = parseFloat(el.temp.value) || 1.0;
    const seed = el.seed.value.trim();

    setBusy(true);
    DESKS.forEach((_, i) => setDeskState(i, "", "IDLE"));
    el.genBadge.textContent = `GEN ${gen} • IDEATING...`;

    const contextHeader = isEvolution
      ? `EVOLVE GENERATION ${gen} of ${domainDesc}.\nPREVIOUS WINNING CONCEPT:\n${nv.currentDossier}\n${customMutation ? `DIRECTOR MUTATION TWIST: ${customMutation}` : "Push it further—make it bolder, weirder, and deeper!"}`
      : `INVENT ${domainDesc}.\n${seed ? `SEED / CONSTRAINT: ${seed}` : "Surprise us with something genuinely original!"}`;

    addLog("boss", `💡 GENERATION ${gen} STARTED`, contextHeader);

    // STAGE 1: Parallel Divergent Ideation
    setDeskState(0, "working", "IDEATING...");
    setDeskState(1, "working", "BLENDING...");

    const runIdeator = async (deskIdx, rolePrompt, demoText) => {
      if (api.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 550));
        return demoText;
      }
      const res = await api.callChat({
        model: nv.desks[deskIdx].modelSel.value,
        temperature: temp,
        maxTokens: 550,
        messages: [
          { role: "system", content: rolePrompt },
          { role: "user", content: `${contextHeader}\n\nPitch 2 distinct, punchy ideas (3-4 sentences each). Avoid generic tropes!` }
        ]
      });
      return res.ok ? res.content : `(Error: ${res.error})`;
    };

    const [pitchesA, pitchesB] = await Promise.all([
      runIdeator(
        0,
        "You are WILD IDEATOR A. Think laterally, break assumptions, and pitch bizarre yet weirdly compelling concepts.",
        `1) "The Chrono-Tax Republic": Citizens pay taxes in future minutes of their lifespan.\n2) "Echo-Blade": Every missed swing spawns a ghost clone that replays your mistake against enemies.`
      ),
      runIdeator(
        1,
        "You are CROSS-DOMAIN BLENDER B. Collide two completely unrelated fields (biology, accounting, theater, meteorology, cooking) into unexpected concepts.",
        `1) "Mycelium Parliament": Laws grow like mushrooms—popular ones spread, ignored ones rot away.\n2) "Sous-Vide Boss Rush": You defeat bosses by raising or lowering the room's temperature while dodging.`
      )
    ]);

    setDeskState(0, "done", "PITCHED");
    setDeskState(1, "done", "BLENDED");
    addLog("bot-0", `🌀 WILD IDEATOR A (Gen ${gen})`, pitchesA);
    addLog("bot-1", `🧬 CROSS-DOMAIN BLENDER B (Gen ${gen})`, pitchesB);

    // STAGE 2: Cliché Killer Critic
    setDeskState(2, "working", "CRITIQUING...");
    el.genBadge.textContent = `GEN ${gen} • CRITIQUING...`;
    let critique = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 500));
      critique = "Novelty Scores: Idea A1 (8/10), Idea B1 (9/10). KILLING all generic 'chosen one' tropes. HYBRID WINNER: Combine Mycelium Parliament + Chrono-Tax so laws literally decay unless citizens feed them attention!";
    } else {
      const res = await api.callChat({
        model: nv.desks[2].modelSel.value,
        temperature: 0.4,
        maxTokens: 650,
        messages: [
          { role: "system", content: "You are the ruthless CLICHÉ KILLER CRITIC. Score each pitch's Novelty (1-10), roast any overused tropes, and pick ONE bold hybrid direction combining the weirdest elements from Ideator A and Blender B." },
          { role: "user", content: `CONTEXT:\n${contextHeader}\n\nIDEATOR A:\n${pitchesA}\n\nBLENDER B:\n${pitchesB}\n\nDeliver your critique and pick the Hybrid Winner!` }
        ]
      });
      critique = res.ok ? res.content : `(Critic Error: ${res.error})`;
    }
    setDeskState(2, "done", "CRITIQUED");
    addLog("chaos", `🔥 CLICHÉ KILLER CRITIC (Gen ${gen})`, critique);

    // STAGE 3: Evolution Architect
    setDeskState(3, "working", "SYNTHESIZING...");
    el.genBadge.textContent = `GEN ${gen} • ARCHITECTING...`;
    let dossier = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 550));
      dossier = `### TITLE: The Living Statute Republic\n- **1-Line Pitch**: A society where laws are bioluminescent organisms that die unless citizens physically debate near them.\n- **Why It's Novel**: Replaces static lawbooks with decaying ecological legislation.\n- **Hidden Catch**: Forgotten laws mutate into feral loopholes.`;
    } else {
      const res = await api.callChat({
        model: nv.desks[3].modelSel.value,
        temperature: 0.6,
        maxTokens: 1100,
        messages: [
          { role: "system", content: "You are the EVOLUTION ARCHITECT. Turn the Critic's winning hybrid into a crisp, memorable Concept Dossier with: **Title**, **1-Line Pitch**, **Why It's Genuinely Novel**, **Core Rules / Mechanics**, and **The Wild Twist / Catch**." },
          { role: "user", content: `CONTEXT:\n${contextHeader}\n\nCRITIC'S HYBRID PICK:\n${critique}\n\nWrite the Gen ${gen} Concept Dossier!` }
        ]
      });
      dossier = res.ok ? res.content : `(Architect Error: ${res.error})`;
    }
    setDeskState(3, "done", `GEN ${gen} READY`);
    nv.currentDossier = dossier;
    nv.historyMd.push(`## GENERATION ${gen}\n\n### Wild Ideator A\n${pitchesA}\n\n### Cross-Domain Blender B\n${pitchesB}\n\n### Cliché Killer Critic\n${critique}\n\n### Concept Dossier\n${dossier}\n`);

    addLog("qa-report", `✨ NOVEL CONCEPT DOSSIER — GEN ${gen}`, dossier);
    el.genBadge.textContent = `GEN ${gen} • COMPLETE`;
    setBusy(false);
  }

  function bindEvents() {
    el.btnRun.addEventListener("click", () => runBrainstorm(false));
    el.btnEvolve.addEventListener("click", () => runBrainstorm(true));
    el.btnCollide.addEventListener("click", () => {
      el.seed.value = COLLISIONS[Math.floor(Math.random() * COLLISIONS.length)];
    });
    el.btnSync.addEventListener("click", () => {
      const m = nv.desks[0]?.modelSel?.value;
      if (!m) return;
      nv.desks.forEach((d) => { d.modelSel.value = m; });
    });
    el.mutateForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.mutateInput.value.trim();
      if (val && nv.generation > 0) {
        el.mutateInput.value = "";
        runBrainstorm(true, val);
      }
    });
    el.btnClear.addEventListener("click", () => {
      nv.generation = 0;
      nv.currentDossier = "";
      nv.historyMd = [];
      DESKS.forEach((_, i) => setDeskState(i, "", "IDLE"));
      el.genBadge.textContent = "GEN 0 • READY";
      el.log.innerHTML = `<div class="empty-feed"><p>💡 <strong>NOVELTY LAB CLEARED!</strong></p></div>`;
      setBusy(false);
    });
    el.btnCopy.addEventListener("click", async () => {
      if (!nv.currentDossier) return;
      try {
        await navigator.clipboard.writeText(nv.currentDossier);
        const prev = el.btnCopy.textContent;
        el.btnCopy.textContent = "✓ COPIED!";
        setTimeout(() => { el.btnCopy.textContent = prev; }, 1400);
      } catch { }
    });
    el.btnExport.addEventListener("click", () => {
      if (nv.historyMd.length === 0) return;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const blob = new Blob([`# CLANKER NOVELTY LAB — EVOLUTION LOG\n\n${nv.historyMd.join("\n---\n\n")}`], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `clanker_novelty_gen${nv.generation}_${stamp}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  bindEvents();
  buildDesks();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.NoveltyApp = {
    onEnter: () => {
      nv.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      nv.active = false;
    }
  };
})();
