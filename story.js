(() => {
  "use strict";

  const STYLES = {
    scifi: {
      label: "Gritty Sci-Fi",
      prompt: "Write in vivid, punchy gritty sci-fi prose with tactile tech details and tension."
    },
    comedy: {
      label: "Chaotic Comedy",
      prompt: "Write in hilarious, fast-paced comedic prose with snappy dialogue and absurd escalation."
    },
    fantasy: {
      label: "Dramatic Fantasy",
      prompt: "Write in sweeping, dramatic epic-fantasy prose with rich atmosphere."
    },
    thriller: {
      label: "Plot-Twist Thriller",
      prompt: "Write in suspenseful thriller prose and end your beat with a clever micro-twist or cliffhanger."
    },
    cozy: {
      label: "Cozy Slice-of-Life",
      prompt: "Write in warm, charming, character-focused slice-of-life prose."
    },
    noir: {
      label: "1920s Detective Noir",
      prompt: "Write in hardboiled 1920s detective noir metaphors, rain-soaked streets, and cynical wit."
    }
  };

  const DEFAULT_AUTHORS = [
    { name: "NOIR-BOT", style: "noir", cls: "bot-0" },
    { name: "GOBLIN-BOT", style: "comedy", cls: "bot-1" },
    { name: "EPIC-BOT", style: "scifi", cls: "boss-private" },
    { name: "TWIST-BOT", style: "thriller", cls: "boss" }
  ];

  const sr = {
    active: false,
    busy: false,
    autoRelay: false,
    nextIdx: 0,
    paragraphCount: 0,
    authors: [],
    entries: [], // { type: "premise"|"steer"|"para", authorIdx, authorName, styleLabel, model, text }
    pendingSteer: "",
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    length: $("sr-length"),
    delay: $("sr-delay"),
    btnSync: $("sr-btn-sync"),
    premise: $("sr-premise"),
    btnStep: $("sr-btn-step"),
    btnAuto: $("sr-btn-auto"),
    btnPause: $("sr-btn-pause"),
    btnExport: $("sr-btn-export"),
    btnCopy: $("sr-btn-copy"),
    btnReset: $("sr-btn-reset"),
    authorsGrid: $("sr-authors"),
    turnBadge: $("sr-turn-badge"),
    log: $("sr-log"),
    steerForm: $("sr-steer-form"),
    steerInput: $("sr-steer-input")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      sr.authors.forEach((a, idx) => api.fillModelSelect(a.modelSel, models, idx, `demo-author-${idx + 1}`));
    }
  }

  function updateTurnBadge() {
    const nextName = sr.authors[sr.nextIdx]?.nameInput?.value?.trim() || `AUTHOR ${sr.nextIdx + 1}`;
    el.turnBadge.textContent = `PARAGRAPH ${sr.paragraphCount} • NEXT: ${nextName}`;
  }

  function buildAuthors() {
    el.authorsGrid.innerHTML = "";
    sr.authors = DEFAULT_AUTHORS.map((def, idx) => {
      const card = document.createElement("div");
      card.className = "panel sw-card";

      const top = document.createElement("div");
      top.className = "sw-card-top";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.maxLength = 18;
      nameInput.value = def.name;
      nameInput.addEventListener("input", updateTurnBadge);

      const statusEl = document.createElement("span");
      statusEl.className = "status-badge";
      statusEl.textContent = idx === 0 ? "HAS BATON" : "WAITING";
      top.appendChild(nameInput);
      top.appendChild(statusEl);

      const controls = document.createElement("div");
      controls.className = "sw-card-controls";
      const modelSel = document.createElement("select");
      const styleSel = document.createElement("select");
      Object.entries(STYLES).forEach(([k, v]) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = v.label;
        styleSel.appendChild(opt);
      });
      styleSel.value = def.style;
      controls.appendChild(modelSel);
      controls.appendChild(styleSel);

      card.appendChild(top);
      card.appendChild(controls);
      el.authorsGrid.appendChild(card);

      return { ...def, idx, nameInput, modelSel, styleSel, cardEl: card, statusEl };
    });

    populateModels(getModels());
    updateTurnBadge();
  }

  function addLog(cls, title, text, metaRight = "") {
    const empty = el.log.querySelector(".empty-feed");
    if (empty) empty.remove();
    const card = document.createElement("div");
    card.className = `msg-card ${cls}`;
    card.innerHTML = `<div class="msg-meta"><span class="msg-sender"></span><span class="msg-stats"></span></div><div class="msg-body"></div>`;
    card.querySelector(".msg-sender").textContent = title;
    card.querySelector(".msg-stats").textContent = metaRight;
    card.querySelector(".msg-body").textContent = text;
    el.log.appendChild(card);
    el.log.scrollTop = el.log.scrollHeight;
  }

  function buildRecentStoryText() {
    const paraTexts = sr.entries
      .filter((e) => e.type === "para" || e.type === "premise")
      .map((e) => e.text);
    const joined = paraTexts.join("\n\n");
    if (joined.length <= 10000) return joined;
    return "... [earlier chapters omitted] ...\n\n" + joined.slice(-10000);
  }

  async function runNextAuthor() {
    if (sr.busy) return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio (or click Demo Mode) before starting the relay!");
      stopAuto();
      return;
    }

    sr.busy = true;
    el.btnStep.disabled = true;

    if (sr.entries.length === 0) {
      const premise = el.premise.value.trim() || "A mysterious signal wakes up every toaster on Mars.";
      sr.entries.push({ type: "premise", text: premise });
      addLog("boss", "📖 OPENING PREMISE (TRON)", premise);
    }

    const idx = sr.nextIdx;
    const author = sr.authors[idx];
    const authorName = author.nameInput.value.trim() || `AUTHOR-${idx + 1}`;
    const styleObj = STYLES[author.styleSel.value] || STYLES.scifi;
    const maxTok = parseInt(el.length.value, 10) || 260;
    const modelId = author.modelSel.value;

    sr.authors.forEach((a, i) => {
      if (i === idx) {
        a.cardEl.classList.add("speaking");
        a.statusEl.textContent = "✍️ WRITING...";
      } else {
        a.cardEl.classList.remove("speaking");
        a.statusEl.textContent = "WAITING";
      }
    });

    const steerNote = sr.pendingSteer;
    sr.pendingSteer = "";

    let reply = "";
    let meta = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 650));
      reply = steerNote
        ? `[${styleObj.label}] Right on cue—${steerNote}! The crew barely had time to duck before the toaster started humming a 1920s jazz tune.`
        : `[${styleObj.label}] Picking up the trail without blinking, ${authorName} watched the hatch hiss open, revealing three glowing levers nobody dared to label.`;
      meta = "demo-bot";
    } else {
      const recentStory = buildRecentStoryText();
      const steerBlock = steerNote ? `\n\nHUMAN DIRECTOR STEERING (MUST HAPPEN NEXT): ${steerNote}` : "";
      const res = await api.callChat({
        model: modelId,
        temperature: 0.85,
        maxTokens: maxTok + 300,
        messages: [
          {
            role: "system",
            content: `You are ${authorName}, one of 4 collaborative authors writing a continuous story relay. ${styleObj.prompt}\nContinue the story DIRECTLY from where the last paragraph left off. Do NOT repeat or summarize earlier paragraphs. Write 1 cohesive paragraph (around ${maxTok <= 160 ? "2-3" : maxTok <= 300 ? "4-5" : "6-8"} sentences).`
          },
          {
            role: "user",
            content: `STORY SO FAR:\n${recentStory}${steerBlock}\n\nContinue the story right now:`
          }
        ]
      });
      reply = res.ok ? (res.content || "(Writer's block!)") : `(Error: ${res.error})`;
      meta = `${modelId} • ${(res.elapsedMs / 1000).toFixed(1)}s`;
    }

    sr.paragraphCount += 1;
    sr.entries.push({
      type: "para",
      authorIdx: idx,
      authorName,
      styleLabel: styleObj.label,
      model: modelId,
      text: reply
    });

    author.cardEl.classList.remove("speaking");
    author.statusEl.textContent = "PASSED BATON";
    addLog(author.cls, `✍️ ${authorName} (${styleObj.label})`, reply, meta);

    sr.nextIdx = (idx + 1) % sr.authors.length;
    sr.authors[sr.nextIdx].statusEl.textContent = "HAS BATON";
    updateTurnBadge();

    sr.busy = false;
    el.btnStep.disabled = false;

    if (sr.autoRelay) {
      const delay = parseInt(el.delay.value, 10) || 1200;
      sr.autoTimer = setTimeout(runNextAuthor, delay);
    }
  }

  function startAuto() {
    sr.autoRelay = true;
    el.btnAuto.disabled = true;
    el.btnPause.disabled = false;
    if (!sr.busy) runNextAuthor();
  }

  function stopAuto() {
    sr.autoRelay = false;
    el.btnAuto.disabled = false;
    el.btnPause.disabled = true;
    if (sr.autoTimer) {
      clearTimeout(sr.autoTimer);
      sr.autoTimer = null;
    }
  }

  function resetStory() {
    stopAuto();
    sr.nextIdx = 0;
    sr.paragraphCount = 0;
    sr.entries = [];
    sr.pendingSteer = "";
    sr.authors.forEach((a, i) => {
      a.cardEl.classList.remove("speaking");
      a.statusEl.textContent = i === 0 ? "HAS BATON" : "WAITING";
    });
    updateTurnBadge();
    el.log.innerHTML = `<div class="empty-feed"><p>📖 <strong>NEW STORY RELAY READY!</strong></p><p>Hit <strong>▶ NEXT AUTHOR</strong> or <strong>🔥 AUTO RELAY</strong>!</p></div>`;
  }

  function buildBookMarkdown() {
    const lines = [
      `# CLANKER STORY RELAY — COLLABORATIVE MANUSCRIPT`,
      `- **Date**: ${new Date().toISOString()}`,
      `- **Paragraphs**: ${sr.paragraphCount}`,
      ""
    ];
    sr.entries.forEach((e) => {
      if (e.type === "premise") {
        lines.push(`## Opening Premise`, e.text, "");
      } else if (e.type === "steer") {
        lines.push(`> **Director Note:** ${e.text}`, "");
      } else {
        lines.push(`### ${e.authorName} (*${e.styleLabel}* — \`${e.model}\`)`, e.text, "");
      }
    });
    return lines.join("\n");
  }

  function bindEvents() {
    document.querySelectorAll(".sr-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.premise.value = chip.getAttribute("data-premise") || "";
      });
    });
    el.btnStep.addEventListener("click", runNextAuthor);
    el.btnAuto.addEventListener("click", startAuto);
    el.btnPause.addEventListener("click", stopAuto);
    el.btnReset.addEventListener("click", resetStory);
    el.btnSync.addEventListener("click", () => {
      const m = sr.authors[0]?.modelSel?.value;
      if (!m) return;
      sr.authors.forEach((a) => { a.modelSel.value = m; });
    });
    el.steerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.steerInput.value.trim();
      if (!val) return;
      el.steerInput.value = "";
      sr.pendingSteer = val;
      sr.entries.push({ type: "steer", text: val });
      addLog("boss", "🧭 DIRECTOR STEERING (QUEUED FOR NEXT AUTHOR)", val);
    });
    el.btnCopy.addEventListener("click", async () => {
      if (sr.entries.length === 0) return;
      try {
        await navigator.clipboard.writeText(buildBookMarkdown());
        const prev = el.btnCopy.textContent;
        el.btnCopy.textContent = "✓ COPIED!";
        setTimeout(() => { el.btnCopy.textContent = prev; }, 1400);
      } catch { }
    });
    el.btnExport.addEventListener("click", () => {
      if (sr.entries.length === 0) return;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const blob = new Blob([buildBookMarkdown()], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `clanker_story_relay_${stamp}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  bindEvents();
  buildAuthors();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.StoryApp = {
    onEnter: () => {
      sr.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      sr.active = false;
      stopAuto();
    }
  };
})();
