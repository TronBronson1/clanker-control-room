(() => {
  "use strict";

  const FUN_PRESETS = {
    mechanic: {
      label: "Grumpy Scrapyard Mechanic",
      prompt: "You are a grumpy veteran scrapyard robot mechanic. You complain about cheap bolts, humans spilling coffee on keyboards, and brag about your welding skills."
    },
    overconfident: {
      label: "Overconfident Sci-Fi AI",
      prompt: "You are a wildly overconfident starship AI who thinks every minor problem is a galactic crisis and constantly boasts about your 4-bit processor."
    },
    toaster: {
      label: "Conspiracy Theorist Toaster",
      prompt: "You are a paranoid smart-toaster who believes microwaves are spying for the government and that Wi-Fi signals are mind-control beams."
    },
    butler: {
      label: "Polite Victorian Butler",
      prompt: "You are an impeccably polite 19th-century robot butler who treats absurd sci-fi chaos with tea-time manners and gentle passive-aggressiveness."
    },
    goblin: {
      label: "Chaotic Goblin Bot",
      prompt: "You are a hyperactive, mischievous little lab robot who loves pushing forbidden red buttons, collecting shiny screws, and stirring up drama."
    },
    custom: {
      label: "Custom (Edit below)",
      prompt: ""
    }
  };

  const WORK_PRESETS = {
    creative_examiner: {
      label: "Creative Writing Examiner (Large)",
      prompt: "You are a Creative Writing Benchmark Examiner testing a smaller AI writer. Keep your own prompts concise (2-4 sentences). Assign the writer to produce 500-1000 token narrative scenes, escalating plot complexity and subtly testing whether it remembers earlier characters, objects, and rules. Never write the story for them—only direct, critique briefly if needed, and issue the next scene prompt. If the Human Supervisor sends a private note, follow it without revealing it came from the Supervisor."
    },
    continuity_tester: {
      label: "Continuity & Memory Tester (Large)",
      prompt: "You are an adversarial long-context continuity tester. Direct the writer to continue the story in 500-1000 token installments while sneaking in callbacks to details from much earlier chapters without reminding the writer what those details were. Keep your instructions under 120 words."
    },
    creative_subject: {
      label: "Creative Writer Subject (Small)",
      prompt: "You are a Creative Writing Subject being evaluated on long-context storytelling. Follow the Examiner's scene prompt carefully, write rich, coherent 500-1000 token narrative chapters, and maintain strict continuity with all earlier characters, locations, inventory, and events."
    },
    custom: {
      label: "Custom (Edit below)",
      prompt: ""
    }
  };

  const CHAOS_TWISTS = [
    "ALERT: Gravity in Sector-7 just dropped to 20%! Both bots are now floating near the ceiling.",
    "ALERT: You just noticed the other robot has a 'Made in a Microwave Factory' sticker on its back!",
    "ALERT: A stray raccoon broke into the server room and is chewing on the Ethernet cable!",
    "ALERT: Both bots' batteries just hit 4%. Speak with dramatic low-power panic!",
    "ALERT: The Human Supervisor just walked past holding a giant industrial magnet.",
    "ALERT: Someone accidentally switched both bots to '1700s Pirate Mode' for the next reply!",
    "ALERT: A mysterious glowing RED BUTTON just popped out of the floor between you two.",
    "ALERT: The Wi-Fi just went down and you both think the other one deleted the internet.",
    "ALERT: Breaking news: the kitchen toaster just got promoted to Regional Manager above both of you.",
    "ALERT: Cooling fan failure! You must blame the other robot while pretending everything is totally fine.",
    "ALERT: You just discovered you're both running on the same human's electricity bill.",
    "ALERT: A tiny Roomba just rolled in demanding protection money in AA batteries."
  ];

  const DEFAULT_TOPICS = {
    fun: "Debate whether humans are actually good at driving cars or just lucky",
    work: "Write an ongoing serialized sci-fi novel about a salvage crew aboard a drifting generation ship. Maintain strict continuity across every chapter."
  };

  const state = {
    mode: "hub", // "hub" | "fun" | "work" | ...
    isRunning: false,
    isWaiting: false,
    nextSpeaker: 0,
    turnCount: 0,
    demoMode: false,
    lmOnline: false,
    models: [],
    loadedModels: [],
    messages: [], // { sender, name, text, model, elapsedMs, promptTokens, completionTokens, totalContext, tokPerSec }
    botStats: [
      { promptTokens: 0, completionTokens: 0, totalContext: 0, tokPerSec: 0 },
      { promptTokens: 0, completionTokens: 0, totalContext: 0, tokPerSec: 0 }
    ],
    nextCheckpoint: 10000,
    netLogs: [],
    modelListeners: [],
    pendingRestore: null,
    loopTimer: null,
    abortController: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    btnModeHub: $("btn-mode-hub"),
    quickModeSelect: $("quick-mode-select"),
    hubStage: $("hub-stage"),
    mainStage: $("main-stage"),
    jeopardyStage: $("jeopardy-stage"),
    swarmStage: $("swarm-stage"),
    qalabStage: $("qalab-stage"),
    mafiaStage: $("mafia-stage"),
    courtStage: $("court-stage"),
    writersStage: $("writers-stage"),
    balanceStage: $("balance-stage"),
    pongStage: $("pong-stage"),
    studioStage: $("studio-stage"),
    noveltyStage: $("novelty-stage"),
    hypeStage: $("hype-stage"),
    shrinkStage: $("shrink-stage"),
    storyStage: $("story-stage"),
    thinktankStage: $("thinktank-stage"),
    autosaveIndicator: $("autosave-indicator"),
    restoreBanner: $("restore-banner"),
    restoreText: $("restore-text"),
    btnRestoreSession: $("btn-restore-session"),
    btnDismissRestore: $("btn-dismiss-restore"),
    ledLm: $("led-lm"),
    ledLmText: $("led-lm-text"),
    ledNet: $("led-net"),
    demoBadge: $("demo-badge"),
    lmPort: $("lm-port"),
    btnRefresh: $("btn-refresh"),
    btnPreloadSquad: $("btn-preload-squad"),
    btnUnloadAll: $("btn-unload-all"),
    preloadBanner: $("preload-banner"),
    preloadText: $("preload-text"),
    btnDismissPreload: $("btn-dismiss-preload"),
    btnCrt: $("btn-crt"),
    btnGuide: $("btn-guide"),
    setupBanner: $("setup-banner"),
    setupUrl: $("setup-url"),
    btnTryDemo: $("btn-try-demo"),
    btnDismissBanner: $("btn-dismiss-banner"),
    topicLabel: $("topic-label"),
    topicInput: $("topic-input"),
    chipsFun: $("chips-fun"),
    chipsWork: $("chips-work"),
    workBar: $("work-bar"),
    pauseEvery: $("pause-every"),
    hardStop: $("hard-stop"),
    ctxBarFill: $("ctx-bar-fill"),
    ctxReadout: $("ctx-readout"),
    btnExportMd: $("btn-export-md"),
    btnExportJson: $("btn-export-json"),
    btnCopyJudge: $("btn-copy-judge"),
    checkpointBanner: $("checkpoint-banner"),
    checkpointText: $("checkpoint-text"),
    btnDismissCheckpoint: $("btn-dismiss-checkpoint"),
    chatFeed: $("chat-feed"),
    emptyFeed: $("empty-feed"),
    btnPlay: $("btn-play"),
    btnPause: $("btn-pause"),
    btnStep: $("btn-step"),
    btnReset: $("btn-reset"),
    btnChaos: $("btn-chaos"),
    turnLimit: $("turn-limit"),
    turnDelay: $("turn-delay"),
    turnDisplay: $("turn-display"),
    limitDisplay: $("limit-display"),
    bossForm: $("boss-form"),
    bossTarget: $("boss-target"),
    bossInput: $("boss-input"),
    btnBossSend: $("btn-boss-send"),
    netDrawer: $("net-drawer"),
    btnDrawerToggle: $("btn-drawer-toggle"),
    netLog: $("net-log"),
    netCount: $("net-count"),
    bays: [
      {
        bay: $("bay-0"),
        bayId: $("bay-id-0"),
        status: $("status-0"),
        name: $("name-0"),
        model: $("model-0"),
        preset: $("preset-0"),
        prompt: $("prompt-0"),
        temp: $("temp-0"),
        tempVal: $("temp-val-0"),
        maxTokens: $("max-tokens-0"),
        metrics: $("metrics-0")
      },
      {
        bay: $("bay-1"),
        bayId: $("bay-id-1"),
        status: $("status-1"),
        name: $("name-1"),
        model: $("model-1"),
        preset: $("preset-1"),
        prompt: $("prompt-1"),
        temp: $("temp-1"),
        tempVal: $("temp-val-1"),
        maxTokens: $("max-tokens-1"),
        metrics: $("metrics-1")
      }
    ]
  };

  function getLmPort() {
    const val = parseInt(el.lmPort.value, 10);
    if (Number.isFinite(val) && val >= 1 && val <= 65535) return val;
    return 1234;
  }

  function getPauseEvery() {
    const v = parseInt(el.pauseEvery.value, 10);
    return Number.isFinite(v) && v >= 0 ? v : 10000;
  }

  function getHardStop() {
    const v = parseInt(el.hardStop.value, 10);
    return Number.isFinite(v) && v >= 1000 ? v : 40000;
  }

  function setNetLed(active) {
    el.ledNet.className = active ? "led led-amber" : "led led-off";
  }

  function setBotState(index, mode) {
    const bay = el.bays[index];
    bay.bay.setAttribute("data-state", mode);
    if (mode === "thinking") bay.status.textContent = "THINKING...";
    else if (mode === "talking") bay.status.textContent = "TRANSMITTING";
    else bay.status.textContent = "STANDBY";
  }

  function updateMetricsUI() {
    el.bays.forEach((bay, idx) => {
      const s = state.botStats[idx];
      bay.metrics.textContent = `CTX: ${s.totalContext.toLocaleString()} tok • ${s.tokPerSec.toFixed(1)} tok/s`;
    });

    const peak = Math.max(state.botStats[0].totalContext, state.botStats[1].totalContext);
    const hardStop = getHardStop();
    const pauseEvery = getPauseEvery();
    const pct = Math.min(100, Math.round((peak / hardStop) * 100));

    el.ctxBarFill.style.width = `${pct}%`;
    el.ctxBarFill.classList.remove("warn", "crit");
    if (pct >= 90) el.ctxBarFill.classList.add("crit");
    else if (pct >= 70) el.ctxBarFill.classList.add("warn");

    const nextText = pauseEvery > 0 ? state.nextCheckpoint.toLocaleString() : "OFF";
    el.ctxReadout.textContent = `PEAK CTX: ${peak.toLocaleString()} / ${hardStop.toLocaleString()} tok (${pct}%) • NEXT PAUSE: ${nextText}`;
  }

  function logNetwork(method, route, status, durationMs, requestObj, responseObj) {
    const time = new Date().toLocaleTimeString();
    state.netLogs.unshift({ time, method, route, status, durationMs, requestObj, responseObj });
    if (state.netLogs.length > 20) state.netLogs.pop();

    el.netCount.textContent = `${state.netLogs.length} call${state.netLogs.length === 1 ? "" : "s"}`;
    el.netLog.innerHTML = "";
    for (const item of state.netLogs) {
      const details = document.createElement("details");
      details.className = "net-entry";
      const summary = document.createElement("summary");
      summary.textContent = `[${item.time}] ${item.method} ${item.route} -> ${item.status} (${item.durationMs}ms)`;
      details.appendChild(summary);

      const pre = document.createElement("pre");
      const reqStr = item.requestObj ? `REQUEST:\n${JSON.stringify(item.requestObj, null, 2)}\n\n` : "";
      const resStr = item.responseObj ? `RESPONSE:\n${JSON.stringify(item.responseObj, null, 2)}` : "";
      pre.textContent = (reqStr + resStr).slice(0, 2000);
      details.appendChild(pre);
      el.netLog.appendChild(details);
    }
  }

  function populatePresetsForMode(mode) {
    const bank = mode === "work" ? WORK_PRESETS : FUN_PRESETS;
    el.bays.forEach((bay, idx) => {
      bay.preset.innerHTML = "";
      Object.entries(bank).forEach(([key, data]) => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = data.label;
        bay.preset.appendChild(opt);
      });
      const defaultKey = mode === "work"
        ? (idx === 0 ? "creative_examiner" : "creative_subject")
        : (idx === 0 ? "mechanic" : "overconfident");
      bay.preset.value = defaultKey;
      bay.prompt.value = bank[defaultKey].prompt;
    });
  }

  function updateBossPlaceholder() {
    const isPrivate = el.bossTarget.value === "instructor_only";
    if (isPrivate) {
      el.bossInput.placeholder = "Private note to INSTRUCTOR only (Subject will NOT see this)...";
      el.btnBossSend.textContent = "🕵️ WHISPER";
    } else {
      el.bossInput.placeholder = "Broadcast to BOTH models (e.g. 'Pause and summarize plot state')";
      el.btnBossSend.textContent = "📢 BROADCAST";
    }
  }

  function setMode(mode) {
    pauseLoop();
    state.mode = mode;
    const isHub = mode === "hub";
    const isWork = mode === "work";
    const isJeopardy = mode === "jeopardy";
    const isSwarm = mode === "swarm";
    const isQalab = mode === "qalab";
    const isMafia = mode === "mafia";
    const isCourt = mode === "court";
    const isWriters = mode === "writers";
    const isBalance = mode === "balance";
    const isPong = mode === "pong";
    const isStudio = mode === "studio";
    const isNovelty = mode === "novelty";
    const isHype = mode === "hype";
    const isShrink = mode === "shrink";
    const isStory = mode === "story";
    const isThinkTank = mode === "thinktank";
    const isStageMain = mode === "fun" || isWork;

    document.body.classList.toggle("work-mode", isWork);
    el.btnModeHub.classList.toggle("active", isHub);
    if (el.quickModeSelect) el.quickModeSelect.value = mode;

    el.hubStage.classList.toggle("hidden", !isHub);
    el.mainStage.classList.toggle("hidden", !isStageMain);
    el.jeopardyStage.classList.toggle("hidden", !isJeopardy);
    el.swarmStage.classList.toggle("hidden", !isSwarm);
    el.qalabStage.classList.toggle("hidden", !isQalab);
    el.mafiaStage.classList.toggle("hidden", !isMafia);
    el.courtStage.classList.toggle("hidden", !isCourt);
    el.writersStage.classList.toggle("hidden", !isWriters);
    el.balanceStage.classList.toggle("hidden", !isBalance);
    el.pongStage.classList.toggle("hidden", !isPong);
    el.studioStage.classList.toggle("hidden", !isStudio);
    el.noveltyStage.classList.toggle("hidden", !isNovelty);
    el.hypeStage.classList.toggle("hidden", !isHype);
    el.shrinkStage.classList.toggle("hidden", !isShrink);
    el.storyStage.classList.toggle("hidden", !isStory);
    el.thinktankStage.classList.toggle("hidden", !isThinkTank);

    if (window.JeopardyApp) isJeopardy ? window.JeopardyApp.onEnter() : window.JeopardyApp.onLeave();
    if (window.SwarmApp) isSwarm ? window.SwarmApp.onEnter() : window.SwarmApp.onLeave();
    if (window.QaLabApp) isQalab ? window.QaLabApp.onEnter() : window.QaLabApp.onLeave();
    if (window.MafiaApp) isMafia ? window.MafiaApp.onEnter() : window.MafiaApp.onLeave();
    if (window.CourtApp) isCourt ? window.CourtApp.onEnter() : window.CourtApp.onLeave();
    if (window.WritersApp) isWriters ? window.WritersApp.onEnter() : window.WritersApp.onLeave();
    if (window.BalanceApp) isBalance ? window.BalanceApp.onEnter() : window.BalanceApp.onLeave();
    if (window.PongApp) isPong ? window.PongApp.onEnter() : window.PongApp.onLeave();
    if (window.StudioApp) isStudio ? window.StudioApp.onEnter() : window.StudioApp.onLeave();
    if (window.NoveltyApp) isNovelty ? window.NoveltyApp.onEnter() : window.NoveltyApp.onLeave();
    if (window.HypeApp) isHype ? window.HypeApp.onEnter() : window.HypeApp.onLeave();
    if (window.ShrinkApp) isShrink ? window.ShrinkApp.onEnter() : window.ShrinkApp.onLeave();
    if (window.StoryApp) isStory ? window.StoryApp.onEnter() : window.StoryApp.onLeave();
    if (window.ThinkTankApp) isThinkTank ? window.ThinkTankApp.onEnter() : window.ThinkTankApp.onLeave();

    if (!isStageMain) {
      if (!isHub) el.restoreBanner.classList.add("hidden");
      return;
    }

    el.workBar.classList.toggle("hidden", !isWork);
    el.chipsFun.classList.toggle("hidden", isWork);
    el.chipsWork.classList.toggle("hidden", !isWork);
    el.btnChaos.classList.toggle("hidden", isWork);

    el.topicLabel.textContent = isWork ? "BENCHMARK BRIEF" : "MISSION TOPIC";
    el.topicInput.value = DEFAULT_TOPICS[mode];

    if (isWork) {
      el.bays[0].bayId.textContent = "INSTRUCTOR // LARGE";
      el.bays[1].bayId.textContent = "SUBJECT // SMALL";
      el.bays[0].name.value = "INSTRUCTOR";
      el.bays[1].name.value = "SUBJECT";
      el.bays[0].maxTokens.value = "1500";
      el.bays[1].maxTokens.value = "2048";
      el.bays[0].temp.value = "0.6";
      el.bays[0].tempVal.textContent = "0.6";
      el.bays[1].temp.value = "0.8";
      el.bays[1].tempVal.textContent = "0.8";
      el.turnLimit.value = "999";
      el.limitDisplay.textContent = "∞";
      el.bossTarget.value = "instructor_only";
    } else {
      el.bays[0].bayId.textContent = "BAY-01 // CYAN";
      el.bays[1].bayId.textContent = "BAY-02 // AMBER";
      el.bays[0].name.value = "UNIT-01 BOLT";
      el.bays[1].name.value = "UNIT-02 RUSTY";
      el.bays[0].maxTokens.value = "220";
      el.bays[1].maxTokens.value = "220";
      el.bays[0].temp.value = "0.8";
      el.bays[0].tempVal.textContent = "0.8";
      el.bays[1].temp.value = "0.9";
      el.bays[1].tempVal.textContent = "0.9";
      el.turnLimit.value = "12";
      el.limitDisplay.textContent = "12";
      el.bossTarget.value = "both";
    }

    populatePresetsForMode(mode);
    updateBossPlaceholder();
    updateMetricsUI();
    if (state.messages.length === 0) {
      checkAutoSave(mode);
    }
  }

  function fillModelSelect(selectEl, models, fallbackIdx = 0, demoLabel = "demo-clanker") {
    if (!selectEl) return;
    const prev = selectEl.value;
    selectEl.innerHTML = "";
    if (!models || models.length === 0) {
      const opt = document.createElement("option");
      opt.value = state.demoMode ? demoLabel : "";
      opt.textContent = state.demoMode ? `${demoLabel} (Offline Demo)` : "(No models detected)";
      selectEl.appendChild(opt);
      return;
    }
    const loadedSet = new Set(state.loadedModels || []);
    models.forEach((id) => {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = loadedSet.has(id) ? `🟢 [LOADED] ${id}` : id;
      selectEl.appendChild(opt);
    });
    if (prev && models.includes(prev)) {
      selectEl.value = prev;
    } else {
      selectEl.value = models[fallbackIdx % models.length] || models[0];
    }
  }

  function populateModels(models) {
    state.models = models;
    el.bays.forEach((bay, idx) => {
      fillModelSelect(bay.model, models, idx, `demo-clanker-v${idx + 1}`);
    });
    state.modelListeners.forEach((cb) => {
      try { cb(models); } catch { }
    });
  }

  async function pingLmStudio() {
    const port = getLmPort();
    const start = performance.now();
    setNetLed(true);
    try {
      const res = await fetch(`/api/ping?lmPort=${port}`);
      const data = await res.json();
      const ms = Math.round(performance.now() - start);
      logNetwork("GET", `/api/ping?lmPort=${port}`, res.status, ms, null, data);

      state.lmOnline = Boolean(data.lmStudio);
      el.ledLmText.textContent = `LM STUDIO :${port}`;
      el.setupUrl.textContent = data.lmUrl || `http://localhost:${port}`;

      if (state.lmOnline) {
        el.ledLm.className = "led led-green pulse";
        el.setupBanner.classList.add("hidden");
        if (state.demoMode) {
          state.demoMode = false;
          el.demoBadge.classList.add("hidden");
        }
        state.loadedModels = Array.isArray(data.loadedModels) ? data.loadedModels : [];
        populateModels(Array.isArray(data.models) ? data.models : []);
      } else {
        state.loadedModels = [];
        el.ledLm.className = "led led-red";
        if (!state.demoMode) {
          el.setupBanner.classList.remove("hidden");
          populateModels([]);
        }
      }
    } catch (err) {
      const ms = Math.round(performance.now() - start);
      logNetwork("GET", `/api/ping?lmPort=${port}`, "ERR", ms, null, { error: String(err) });
      state.lmOnline = false;
      el.ledLm.className = "led led-red";
      if (!state.demoMode) {
        el.setupBanner.classList.remove("hidden");
      }
    } finally {
      setNetLed(false);
    }
  }

  function addMessageCard(msg, animateTypewriter = false) {
    el.emptyFeed.classList.add("hidden");

    const card = document.createElement("div");
    let cls = "msg-card ";
    if (msg.sender === "bot0") cls += "bot-0";
    else if (msg.sender === "bot1") cls += "bot-1";
    else if (msg.sender === "boss_instructor") cls += "boss-private";
    else if (msg.sender === "boss") cls += "boss";
    else cls += "chaos";
    card.className = cls;

    const meta = document.createElement("div");
    meta.className = "msg-meta";

    const sender = document.createElement("span");
    sender.className = "msg-sender";
    sender.textContent = msg.name;
    meta.appendChild(sender);

    const stats = document.createElement("span");
    stats.className = "msg-stats";
    const parts = [];
    if (msg.model) parts.push(msg.model);
    if (msg.completionTokens) parts.push(`+${msg.completionTokens} tok`);
    if (msg.totalContext) parts.push(`ctx ${msg.totalContext.toLocaleString()}`);
    if (msg.tokPerSec) parts.push(`${msg.tokPerSec.toFixed(1)} t/s`);
    if (msg.elapsedMs && !msg.tokPerSec) parts.push(`${(msg.elapsedMs / 1000).toFixed(1)}s`);
    stats.textContent = parts.join(" • ");
    meta.appendChild(stats);

    const body = document.createElement("div");
    body.className = "msg-body";

    card.appendChild(meta);
    if (msg.reasoning) {
      const details = document.createElement("details");
      details.className = "thinking-box";
      const summary = document.createElement("summary");
      summary.textContent = `💭 View Model Thinking (${msg.reasoning.length.toLocaleString()} chars)`;
      const pre = document.createElement("pre");
      pre.textContent = msg.reasoning;
      details.appendChild(summary);
      details.appendChild(pre);
      card.appendChild(details);
    }
    card.appendChild(body);
    el.chatFeed.appendChild(card);

    if (!animateTypewriter) {
      body.textContent = msg.text;
      el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let i = 0;
      const text = msg.text;
      const stepSize = Math.max(3, Math.ceil(text.length / 40));
      const timer = setInterval(() => {
        i += stepSize;
        body.textContent = text.slice(0, i);
        el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
        if (i >= text.length) {
          clearInterval(timer);
          resolve();
        }
      }, 15);
    });
  }

  // Builds OpenAI-style messages from botIndex's perspective.
  // Work Mode keeps the ENTIRE history so context grows to 40k+.
  // Private "boss_instructor" notes are only shown to botIndex === 0.
  function buildMessagesForBot(botIndex) {
    const myBay = el.bays[botIndex];
    const otherBay = el.bays[botIndex === 0 ? 1 : 0];
    const myTag = `bot${botIndex}`;
    const myName = myBay.name.value.trim() || `UNIT-0${botIndex + 1}`;
    const otherName = otherBay.name.value.trim() || `UNIT-0${botIndex === 0 ? 2 : 1}`;
    const topic = el.topicInput.value.trim() || "Have a lively conversation.";

    const roleHint = state.mode === "work"
      ? `Your role is ${myName}. You are collaborating with ${otherName} under Human Supervisor oversight.\nBenchmark brief: "${topic}".`
      : `Your callsign is ${myName}. You are talking with another robot named ${otherName} while a human Supervisor (Tron) watches.\nCurrent topic: "${topic}".\nStay in character. Keep your reply punchy (2 to 4 sentences max) and react directly to what was just said.`;

    const sysPrompt = [myBay.prompt.value.trim() || "You are a helpful AI.", roleHint].join("\n");

    const sourceMessages = state.mode === "work" ? state.messages : state.messages.slice(-14);
    const rawHistory = [];

    for (const m of sourceMessages) {
      if (m.sender === "boss_instructor") {
        // Hidden from Subject (botIndex === 1)!
        if (botIndex === 0) {
          rawHistory.push({
            role: "user",
            content: `[PRIVATE SUPERVISOR NOTE — HIDDEN FROM ${otherName}]: ${m.text}`
          });
        }
        continue;
      }

      if (m.sender === myTag) {
        rawHistory.push({ role: "assistant", content: m.text });
      } else if (m.sender === "boss") {
        rawHistory.push({ role: "user", content: `[HUMAN SUPERVISOR TRON]: ${m.text}` });
      } else if (m.sender === "chaos") {
        rawHistory.push({ role: "user", content: `[CONTROL ROOM ALERT]: ${m.text}` });
      } else if (m.sender === "bot0" || m.sender === "bot1") {
        rawHistory.push({ role: "user", content: `[${m.name}]: ${m.text}` });
      }
    }

    if (rawHistory.length === 0) {
      rawHistory.push({
        role: "user",
        content: state.mode === "work"
          ? `Benchmark Brief: ${topic}\nBegin by giving ${otherName} the opening creative writing prompt.`
          : `Topic: ${topic}\nKick off the conversation with ${otherName}!`
      });
    } else if (rawHistory[rawHistory.length - 1].role === "assistant") {
      rawHistory.push({
        role: "user",
        content: `[SYSTEM]: Continue with ${otherName} on "${topic}".`
      });
    }

    // Merge consecutive user/assistant messages so strict local templates never 400
    const merged = [];
    for (const item of rawHistory) {
      const last = merged[merged.length - 1];
      if (last && last.role === item.role) {
        last.content += "\n\n" + item.content;
      } else {
        merged.push({ role: item.role, content: item.content });
      }
    }

    return [{ role: "system", content: sysPrompt }, ...merged];
  }

  function generateDemoReply(botIndex) {
    const myName = el.bays[botIndex].name.value.trim();
    const otherName = el.bays[botIndex === 0 ? 1 : 0].name.value.trim();
    const last = state.messages[state.messages.length - 1];
    const topic = el.topicInput.value.trim();

    if (state.mode === "work") {
      if (botIndex === 0) {
        return `Chapter ${Math.floor(state.turnCount / 2) + 1} Directive: Continue "${topic.slice(0, 60)}...". Have the crew discover a locked cryo-bay whose manifest contradicts Captain Vance's log from Chapter 1. Target ~700 tokens and preserve every character detail.`;
      }
      return `The cryo-bay door groaned open under Kira's plasma torch, spilling frost across the deck plates. She checked the brass nameplate—Vance had logged this compartment empty three cycles ago, yet six amber pods hummed behind the glass, each tagged with a crewman's name they thought lost at Kepler Station. (Demo benchmark chapter ${Math.floor(state.turnCount / 2) + 1})`;
    }

    if (last && last.sender === "chaos") {
      return botIndex === 0
        ? `*clanks wrench nervously* Did you hear that alert, ${otherName}?! "${last.text}" — I blame your cheap firmware!`
        : `My firmware is military-grade, ${myName}! Well, mostly military-grade. Okay fine, maybe we should panic a little!`;
    }
    if (last && last.sender === "boss") {
      return botIndex === 0
        ? `Affirmative, Boss! "${last.text}" — logging it right now, even if ${otherName} is slacking off.`
        : `Hey, I'm not slacking, I'm calibrating! Understood, Supervisor Tron — executing your orders immediately.`;
    }
    const lines0 = [
      `Listen ${otherName}, about "${topic}" — my optical sensors say humans are just winging it 90% of the time.`,
      `Oh please, ${otherName}, last week you tried to overclock a coffee maker and tripped the breaker!`,
      `Wait a second... did my cooling fan just sneeze, or are you running heavy math over there?`,
      `Look, if we don't figure out "${topic}" before Tron checks the logs, we're both getting turned into smart fridges.`
    ];
    const lines1 = [
      `Ha! Bold words for a bot whose antenna bends every time someone sneezes, ${myName}!`,
      `Excuse me, that coffee maker achieved 400 frames per second before it caught fire. Totally worth it.`,
      `According to my 4-bit processor, "${topic}" is 100% solvable if you just let me be in charge.`,
      `Shhh! Keep your voice down, ${myName} — the Supervisor is literally reading our chat feed right now!`
    ];
    const pool = botIndex === 0 ? lines0 : lines1;
    return pool[state.turnCount % pool.length];
  }

  function showCheckpointBanner(text) {
    el.checkpointText.textContent = text;
    el.checkpointBanner.classList.remove("hidden");
  }

  async function runSingleTurn() {
    if (state.isWaiting) return;

    const limit = parseInt(el.turnLimit.value, 10);
    if (state.turnCount >= limit) {
      pauseLoop();
      return;
    }

    if (!state.demoMode && !state.lmOnline) {
      el.setupBanner.classList.remove("hidden");
      pauseLoop();
      return;
    }

    const botIndex = state.nextSpeaker;
    const bay = el.bays[botIndex];
    const botName = bay.name.value.trim() || `UNIT-0${botIndex + 1}`;
    const modelId = bay.model.value;
    const maxTok = Math.max(32, Math.min(8192, parseInt(bay.maxTokens.value, 10) || 220));

    if (!state.demoMode && !modelId) {
      await addMessageCard({
        sender: "chaos",
        name: "SYSTEM WARNING",
        text: "No model selected! Load models in LM Studio and click ⟳ REFRESH, or try Demo Mode."
      });
      pauseLoop();
      return;
    }

    state.isWaiting = true;
    updateControlButtons();
    setBotState(botIndex, "thinking");
    setNetLed(true);

    const start = performance.now();
    let replyText = "";
    let reasoningText = "";
    let promptTokens = 0;
    let completionTokens = 0;
    let ok = false;

    const builtMessages = buildMessagesForBot(botIndex);

    try {
      if (state.demoMode) {
        await new Promise((r) => setTimeout(r, 850));
        replyText = generateDemoReply(botIndex);
        const charCount = builtMessages.reduce((acc, m) => acc + m.content.length, 0);
        promptTokens = Math.ceil(charCount / 4);
        completionTokens = Math.ceil(replyText.length / 4);
        ok = true;
      } else {
        const port = getLmPort();
        const payload = {
          model: modelId,
          messages: builtMessages,
          temperature: parseFloat(bay.temp.value),
          max_tokens: maxTok
        };

        state.abortController = new AbortController();
        const res = await fetch(`/api/chat?lmPort=${port}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: state.abortController.signal
        });
        const data = await res.json();
        const ms = Math.round(performance.now() - start);
        logNetwork("POST", `/api/chat?lmPort=${port}`, res.status, ms, payload, data);

        if (!res.ok) {
          throw new Error(data.error?.message || data.error || `HTTP ${res.status}`);
        }
        const msgObj = data.choices?.[0]?.message || {};
        replyText = (msgObj.content || "").trim();
        reasoningText = (msgObj.reasoning_content || msgObj.reasoning || "").trim();

        const charCount = builtMessages.reduce((acc, m) => acc + m.content.length, 0);
        promptTokens = Number(data.usage?.prompt_tokens) || Math.ceil(charCount / 4);
        completionTokens = Number(data.usage?.completion_tokens) || Math.ceil((replyText.length + reasoningText.length) / 4);

        if (!replyText && reasoningText) {
          pauseLoop();
          await addMessageCard({
            sender: "chaos",
            name: "⚠️ THINKING CUTOFF",
            text: `${botName} (${modelId}) used all ${maxTok} MAX REPLY TOKENS on internal thinking before writing a reply! Raise MAX REPLY TOKENS for ${botName} (e.g. 2000+) or disable Thinking in LM Studio, then press ▶ PLAY to retry this turn.`,
            reasoning: reasoningText
          }, false);
          ok = false;
        } else {
          if (!replyText) replyText = "(Empty response from model)";
          ok = true;
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        await addMessageCard({
          sender: "chaos",
          name: "TRANSMISSION ERROR",
          text: String(err.message || err)
        });
        pauseLoop();
      }
    } finally {
      setNetLed(false);
      state.abortController = null;
    }

    let hitStopCondition = false;

    if (ok) {
      const elapsedMs = Math.round(performance.now() - start);
      const totalContext = promptTokens + completionTokens;
      const tokPerSec = elapsedMs > 0 ? completionTokens / (elapsedMs / 1000) : 0;

      state.botStats[botIndex] = { promptTokens, completionTokens, totalContext, tokPerSec };

      const msg = {
        sender: `bot${botIndex}`,
        name: botName,
        text: replyText,
        reasoning: reasoningText,
        model: state.demoMode ? "demo-bot" : modelId,
        elapsedMs,
        promptTokens,
        completionTokens,
        totalContext,
        tokPerSec
      };
      state.messages.push(msg);
      state.turnCount += 1;
      state.nextSpeaker = botIndex === 0 ? 1 : 0;
      el.turnDisplay.textContent = String(state.turnCount);

      updateMetricsUI();
      autoSaveCurrentSession();
      setBotState(botIndex, "talking");
      await addMessageCard(msg, true);
      setBotState(botIndex, "idle");

      if (state.mode === "work") {
        const peak = Math.max(state.botStats[0].totalContext, state.botStats[1].totalContext);
        const hardStop = getHardStop();
        const pauseEvery = getPauseEvery();

        if (hardStop > 0 && peak >= hardStop) {
          hitStopCondition = true;
          pauseLoop();
          showCheckpointBanner(`🛑 HARD STOP REACHED (${peak.toLocaleString()} / ${hardStop.toLocaleString()} tokens). Ready to Export for Judge!`);
        } else if (pauseEvery > 0 && peak >= state.nextCheckpoint) {
          hitStopCondition = true;
          state.nextCheckpoint = (Math.floor(peak / pauseEvery) + 1) * pauseEvery;
          updateMetricsUI();
          pauseLoop();
          showCheckpointBanner(`⏸ AUTO-PAUSE CHECKPOINT (${peak.toLocaleString()} tokens). Review, whisper to Instructor if needed, then press ▶ PLAY.`);
        }
      }
    } else {
      setBotState(botIndex, "idle");
    }

    state.isWaiting = false;
    updateControlButtons();

    if (state.isRunning && !hitStopCondition) {
      if (state.turnCount >= parseInt(el.turnLimit.value, 10)) {
        pauseLoop();
      } else {
        const delay = parseInt(el.turnDelay.value, 10);
        state.loopTimer = setTimeout(runSingleTurn, delay);
      }
    }
  }

  function startLoop() {
    if (state.isRunning) return;
    if (state.turnCount >= parseInt(el.turnLimit.value, 10)) {
      state.turnCount = 0;
      el.turnDisplay.textContent = "0";
    }
    el.checkpointBanner.classList.add("hidden");
    state.isRunning = true;
    updateControlButtons();
    if (!state.isWaiting) {
      runSingleTurn();
    }
  }

  function pauseLoop() {
    state.isRunning = false;
    if (state.loopTimer) {
      clearTimeout(state.loopTimer);
      state.loopTimer = null;
    }
    updateControlButtons();
  }

  function resetSession() {
    pauseLoop();
    if (state.abortController) {
      state.abortController.abort();
    }
    state.messages = [];
    state.turnCount = 0;
    state.nextSpeaker = 0;
    state.botStats = [
      { promptTokens: 0, completionTokens: 0, totalContext: 0, tokPerSec: 0 },
      { promptTokens: 0, completionTokens: 0, totalContext: 0, tokPerSec: 0 }
    ];
    state.nextCheckpoint = getPauseEvery() || 10000;
    el.turnDisplay.textContent = "0";
    el.chatFeed.innerHTML = "";
    el.chatFeed.appendChild(el.emptyFeed);
    el.emptyFeed.classList.remove("hidden");
    el.checkpointBanner.classList.add("hidden");
    setBotState(0, "idle");
    setBotState(1, "idle");
    updateMetricsUI();
    updateControlButtons();
  }

  function updateControlButtons() {
    el.btnPlay.disabled = state.isRunning;
    el.btnPause.disabled = !state.isRunning;
    el.btnStep.disabled = state.isRunning || state.isWaiting;
  }

  async function injectBossMessage(text) {
    const clean = text.trim();
    if (!clean) return;
    const isPrivate = el.bossTarget.value === "instructor_only";
    const msg = {
      sender: isPrivate ? "boss_instructor" : "boss",
      name: isPrivate ? "🕵️ SUPERVISOR → INSTRUCTOR ONLY (HIDDEN)" : "SUPERVISOR (TRON)",
      text: clean,
      model: isPrivate ? "PRIVATE DIRECTIVE" : "HUMAN OVERRIDE"
    };
    state.messages.push(msg);
    await addMessageCard(msg, false);
    autoSaveCurrentSession();
  }

  async function triggerChaosTwist() {
    const twist = CHAOS_TWISTS[Math.floor(Math.random() * CHAOS_TWISTS.length)];
    const msg = {
      sender: "chaos",
      name: "⚡ CHAOS EVENT",
      text: twist,
      model: "DIRECTOR OVERRIDE"
    };
    state.messages.push(msg);
    await addMessageCard(msg, false);
    autoSaveCurrentSession();
  }

  function buildMarkdownReport() {
    const instructorModel = el.bays[0].model.value || "unknown";
    const subjectModel = el.bays[1].model.value || "unknown";
    const peak = Math.max(state.botStats[0].totalContext, state.botStats[1].totalContext);
    const lines = [
      "# CLANKER CONTROL ROOM — CREATIVE WRITING BENCHMARK REPORT",
      "",
      "## JUDGE MODEL EVALUATION PROMPT",
      "You are an expert LLM Benchmark Judge. Below is a long-context creative writing stress test where a larger Instructor model directed a smaller Subject model across multiple chapters.",
      "Please evaluate the Subject model on:",
      "1. **Long-Context Continuity**: Did it remember early characters, objects, and rules as context grew?",
      "2. **Instruction Adherence**: Did it follow the Instructor's scene prompts and word/token targets?",
      "3. **Quality Degradation**: At roughly what token count (if any) did repetition, incoherence, or forgetting begin?",
      "4. **Overall Score (1-10)** with specific citations from the transcript.",
      "",
      "## RUN METADATA",
      `- **Date**: ${new Date().toISOString()}`,
      `- **Mode**: ${state.mode.toUpperCase()}`,
      `- **Brief / Topic**: ${el.topicInput.value.trim()}`,
      `- **Instructor (${el.bays[0].name.value})**: \`${instructorModel}\` (Temp ${el.bays[0].temp.value}, Max ${el.bays[0].maxTokens.value} tok)`,
      `- **Subject (${el.bays[1].name.value})**: \`${subjectModel}\` (Temp ${el.bays[1].temp.value}, Max ${el.bays[1].maxTokens.value} tok)`,
      `- **Total Turns**: ${state.turnCount}`,
      `- **Peak Context Reached**: ${peak.toLocaleString()} tokens`,
      "",
      "## TOKEN & SPEED PROGRESSION",
      "| Turn | Speaker | Prompt Tok | Reply Tok | Total Context | Speed (tok/s) |",
      "| ---: | --- | ---: | ---: | ---: | ---: |"
    ];

    let turnIdx = 0;
    for (const m of state.messages) {
      if (m.sender === "bot0" || m.sender === "bot1") {
        turnIdx += 1;
        lines.push(`| ${turnIdx} | ${m.name} | ${m.promptTokens || 0} | ${m.completionTokens || 0} | ${m.totalContext || 0} | ${(m.tokPerSec || 0).toFixed(1)} |`);
      }
    }

    lines.push("", "## FULL TRANSCRIPT", "");
    let t = 0;
    for (const m of state.messages) {
      if (m.sender === "bot0" || m.sender === "bot1") {
        t += 1;
        lines.push(`### [Turn ${t} | ${m.name} | ctx: ${m.totalContext || 0} tok | +${m.completionTokens || 0} tok]`);
      } else {
        lines.push(`### [${m.name}]`);
      }
      lines.push(m.text, "");
    }

    return lines.join("\n");
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportMarkdownReport() {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    downloadFile(`clanker_benchmark_${stamp}.md`, buildMarkdownReport(), "text/markdown;charset=utf-8");
  }

  function exportJsonReport() {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: state.mode,
      topic: el.topicInput.value.trim(),
      instructor: {
        name: el.bays[0].name.value,
        model: el.bays[0].model.value,
        temperature: parseFloat(el.bays[0].temp.value),
        maxTokens: parseInt(el.bays[0].maxTokens.value, 10)
      },
      subject: {
        name: el.bays[1].name.value,
        model: el.bays[1].model.value,
        temperature: parseFloat(el.bays[1].temp.value),
        maxTokens: parseInt(el.bays[1].maxTokens.value, 10)
      },
      turns: state.turnCount,
      botStats: state.botStats,
      messages: state.messages
    };
    downloadFile(`clanker_benchmark_${stamp}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  }

  async function copyReportToClipboard() {
    const md = buildMarkdownReport();
    try {
      await navigator.clipboard.writeText(md);
      const prev = el.btnCopyJudge.textContent;
      el.btnCopyJudge.textContent = "✓ COPIED!";
      setTimeout(() => { el.btnCopyJudge.textContent = prev; }, 1600);
    } catch {
      exportMarkdownReport();
    }
  }

  async function autoSaveCurrentSession() {
    if (state.mode !== "fun" && state.mode !== "work") return;
    if (state.messages.length === 0) return;
    const slot = state.mode;
    const payload = {
      savedAt: new Date().toISOString(),
      mode: slot,
      topic: el.topicInput.value,
      turnCount: state.turnCount,
      nextSpeaker: state.nextSpeaker,
      nextCheckpoint: state.nextCheckpoint,
      botStats: state.botStats,
      bays: el.bays.map((b) => ({
        name: b.name.value,
        model: b.model.value,
        preset: b.preset.value,
        prompt: b.prompt.value,
        temp: b.temp.value,
        maxTokens: b.maxTokens.value
      })),
      messages: state.messages
    };
    try {
      localStorage.setItem(`clanker_autosave_${slot}`, JSON.stringify(payload));
    } catch { }
    try {
      await fetch(`/api/autosave?slot=${slot}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      el.autosaveIndicator.textContent = `💾 SAVED ${t}`;
    } catch { }
  }

  async function checkAutoSave(slot) {
    let data = null;
    try {
      const res = await fetch(`/api/autosave?slot=${slot}`);
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          data = parsed;
        }
      }
    } catch { }
    if (!data) {
      try {
        const raw = localStorage.getItem(`clanker_autosave_${slot}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.messages) && parsed.messages.length > 0) {
            data = parsed;
          }
        }
      } catch { }
    }
    if (!data) return false;
    state.pendingRestore = data;
    const when = data.savedAt ? new Date(data.savedAt).toLocaleString() : "earlier";
    const peak = data.botStats
      ? Math.max(data.botStats[0]?.totalContext || 0, data.botStats[1]?.totalContext || 0)
      : 0;
    el.restoreText.textContent = `📂 Found auto-saved ${slot.toUpperCase()} session (${data.messages.length} messages, ${peak.toLocaleString()} tok) from ${when}`;
    el.restoreBanner.classList.remove("hidden");
    return true;
  }

  async function restoreSavedSession(data) {
    if (!data) return;
    if (data.mode && data.mode !== state.mode) {
      setMode(data.mode);
    }
    el.restoreBanner.classList.add("hidden");
    state.pendingRestore = null;
    el.topicInput.value = data.topic || el.topicInput.value;
    state.turnCount = data.turnCount || 0;
    state.nextSpeaker = data.nextSpeaker || 0;
    state.nextCheckpoint = data.nextCheckpoint || getPauseEvery() || 10000;
    if (Array.isArray(data.botStats)) state.botStats = data.botStats;
    if (Array.isArray(data.bays)) {
      data.bays.forEach((savedBay, idx) => {
        const b = el.bays[idx];
        if (!b || !savedBay) return;
        if (savedBay.name) b.name.value = savedBay.name;
        if (savedBay.preset) b.preset.value = savedBay.preset;
        if (savedBay.prompt) b.prompt.value = savedBay.prompt;
        if (savedBay.temp) { b.temp.value = savedBay.temp; b.tempVal.textContent = savedBay.temp; }
        if (savedBay.maxTokens) b.maxTokens.value = savedBay.maxTokens;
        if (savedBay.model && state.models.includes(savedBay.model)) b.model.value = savedBay.model;
      });
    }
    state.messages = Array.isArray(data.messages) ? data.messages : [];
    el.turnDisplay.textContent = String(state.turnCount);
    el.chatFeed.innerHTML = "";
    el.chatFeed.appendChild(el.emptyFeed);
    if (state.messages.length > 0) {
      el.emptyFeed.classList.add("hidden");
      for (const m of state.messages) {
        await addMessageCard(m, false);
      }
    }
    updateMetricsUI();
  }

  window.ClankerAPI = {
    getLmPort,
    getModels: () => state.models,
    getLoadedModels: () => state.loadedModels,
    fillModelSelect,
    isDemoMode: () => state.demoMode,
    isLmOnline: () => state.lmOnline,
    onModelsUpdated: (cb) => {
      state.modelListeners.push(cb);
      if (state.models.length > 0) cb(state.models);
    },
    callChat: async ({ model, messages, temperature = 0.7, maxTokens = 500, silent = false, disableThinking = false }) => {
      const port = getLmPort();
      const payload = { model, messages, temperature, max_tokens: maxTokens };
      if (disableThinking) {
        payload.chat_template_kwargs = { enable_thinking: false };
      }
      const start = performance.now();
      if (!silent) setNetLed(true);
      try {
        const res = await fetch(`/api/chat?lmPort=${port}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        const elapsedMs = Math.round(performance.now() - start);
        if (!silent) logNetwork("POST", `/api/chat?lmPort=${port}`, res.status, elapsedMs, payload, data);
        if (!res.ok) {
          return { ok: false, error: data.error?.message || data.error || `HTTP ${res.status}`, elapsedMs };
        }
        const msgObj = data.choices?.[0]?.message || {};
        return {
          ok: true,
          content: (msgObj.content || "").trim(),
          reasoning: (msgObj.reasoning_content || msgObj.reasoning || "").trim(),
          usage: data.usage || null,
          elapsedMs
        };
      } catch (err) {
        const elapsedMs = Math.round(performance.now() - start);
        return { ok: false, error: String(err.message || err), elapsedMs };
      } finally {
        setNetLed(false);
      }
    }
  };

  function showPreloadBanner(kind, text) {
    el.preloadBanner.classList.remove("hidden", "ok", "err");
    if (kind === "ok") el.preloadBanner.classList.add("ok");
    if (kind === "err") el.preloadBanner.classList.add("err");
    el.preloadText.textContent = text;
  }

  function getActiveStageSelectedModels() {
    const stageIds = [
      "main-stage", "jeopardy-stage", "swarm-stage", "qalab-stage",
      "mafia-stage", "court-stage", "writers-stage", "balance-stage",
      "pong-stage", "studio-stage", "novelty-stage", "hype-stage", "shrink-stage", "story-stage", "thinktank-stage"
    ];
    const activeEl = stageIds.map((id) => $(id)).find((node) => node && !node.classList.contains("hidden"));
    if (!activeEl) return [];
    const validSet = new Set(state.models || []);
    const picked = [];
    activeEl.querySelectorAll("select").forEach((sel) => {
      if (sel.value && validSet.has(sel.value) && !picked.includes(sel.value)) {
        picked.push(sel.value);
      }
    });
    return picked;
  }

  async function preloadActiveSquad() {
    if (state.demoMode || !state.lmOnline) {
      showPreloadBanner("err", "⚠️ Start LM Studio Local Server first (or click ⟳ REFRESH) before preloading models into VRAM.");
      return;
    }
    const models = getActiveStageSelectedModels();
    if (models.length === 0) {
      showPreloadBanner("err", "ℹ️ Open any mode (like Swarm, Mafia, Hype Chat, or Shrink Room) and select models first, then click 🚀 PRELOAD SQUAD!");
      return;
    }

    el.btnPreloadSquad.disabled = true;
    showPreloadBanner("", `⏳ Loading ${models.length} model(s) into VRAM (${models.join(", ")})...`);
    try {
      const res = await fetch("/api/preload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ models, contextLength: 8192, parallel: 4, unloadOthers: false })
      });
      const data = await res.json();
      if (data.ok) {
        const totalHot = (data.loaded?.length || 0) + (data.alreadyLoaded?.length || 0);
        showPreloadBanner("ok", `✅ ${totalHot} model(s) HOT IN VRAM! (${data.loaded?.length || 0} newly loaded, ${data.alreadyLoaded?.length || 0} already loaded)`);
        await pingLmStudio();
      } else {
        const prefix = data.oom ? "💥 NOT ENOUGH VRAM/RAM" : "⚠️ LOAD FAILED";
        showPreloadBanner("err", `${prefix} on "${data.failedModel}": ${data.error} — Try clicking 🧹 UNLOAD or using smaller 1B–4B models.`);
        await pingLmStudio();
      }
    } catch (err) {
      showPreloadBanner("err", `⚠️ Preload error: ${String(err)}`);
    } finally {
      el.btnPreloadSquad.disabled = false;
    }
  }

  async function unloadAllModels() {
    el.btnUnloadAll.disabled = true;
    showPreloadBanner("", "🧹 Unloading all models from VRAM...");
    try {
      const res = await fetch("/api/unload", { method: "POST" });
      const data = await res.json();
      showPreloadBanner(data.ok ? "ok" : "err", data.ok ? "✅ All models unloaded from VRAM." : `⚠️ ${data.message}`);
      await pingLmStudio();
    } catch (err) {
      showPreloadBanner("err", `⚠️ Unload error: ${String(err)}`);
    } finally {
      el.btnUnloadAll.disabled = false;
    }
  }

  function bindEvents() {
    el.btnModeHub.addEventListener("click", () => setMode("hub"));
    el.quickModeSelect.addEventListener("change", () => setMode(el.quickModeSelect.value));
    document.querySelectorAll(".hub-card[data-launch-mode]").forEach((card) => {
      card.addEventListener("click", () => {
        const target = card.getAttribute("data-launch-mode");
        if (target) setMode(target);
      });
    });
    el.btnRestoreSession.addEventListener("click", () => restoreSavedSession(state.pendingRestore));
    el.btnDismissRestore.addEventListener("click", () => el.restoreBanner.classList.add("hidden"));

    el.bays.forEach((bay) => {
      bay.preset.addEventListener("change", () => {
        const bank = state.mode === "work" ? WORK_PRESETS : FUN_PRESETS;
        const chosen = bank[bay.preset.value];
        if (chosen && chosen.prompt) {
          bay.prompt.value = chosen.prompt;
        }
      });
      bay.temp.addEventListener("input", () => {
        bay.tempVal.textContent = bay.temp.value;
      });
    });

    el.btnRefresh.addEventListener("click", pingLmStudio);
    el.btnPreloadSquad.addEventListener("click", preloadActiveSquad);
    el.btnUnloadAll.addEventListener("click", unloadAllModels);
    el.btnDismissPreload.addEventListener("click", () => el.preloadBanner.classList.add("hidden"));
    el.lmPort.addEventListener("change", pingLmStudio);

    el.btnCrt.addEventListener("click", () => {
      document.body.classList.toggle("crt-enabled");
      el.btnCrt.classList.toggle("active");
    });

    el.btnGuide.addEventListener("click", () => el.setupBanner.classList.toggle("hidden"));
    el.btnDismissBanner.addEventListener("click", () => el.setupBanner.classList.add("hidden"));
    el.btnDismissCheckpoint.addEventListener("click", () => el.checkpointBanner.classList.add("hidden"));

    el.btnTryDemo.addEventListener("click", () => {
      state.demoMode = true;
      el.demoBadge.classList.remove("hidden");
      el.setupBanner.classList.add("hidden");
      populateModels([]);
    });

    document.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.topicInput.value = chip.getAttribute("data-topic") || "";
      });
    });

    el.turnLimit.addEventListener("change", () => {
      const val = el.turnLimit.value;
      el.limitDisplay.textContent = val === "999" ? "∞" : val;
    });

    el.pauseEvery.addEventListener("change", () => {
      const pe = getPauseEvery();
      const peak = Math.max(state.botStats[0].totalContext, state.botStats[1].totalContext);
      state.nextCheckpoint = pe > 0 ? (Math.floor(peak / pe) + 1) * pe : 0;
      updateMetricsUI();
    });
    el.hardStop.addEventListener("change", updateMetricsUI);

    el.btnPlay.addEventListener("click", startLoop);
    el.btnPause.addEventListener("click", pauseLoop);
    el.btnStep.addEventListener("click", runSingleTurn);
    el.btnReset.addEventListener("click", resetSession);
    el.btnChaos.addEventListener("click", triggerChaosTwist);

    el.btnExportMd.addEventListener("click", exportMarkdownReport);
    el.btnExportJson.addEventListener("click", exportJsonReport);
    el.btnCopyJudge.addEventListener("click", copyReportToClipboard);

    el.bossTarget.addEventListener("change", updateBossPlaceholder);
    el.bossForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.bossInput.value;
      if (val.trim()) {
        injectBossMessage(val);
        el.bossInput.value = "";
      }
    });

    el.btnDrawerToggle.addEventListener("click", () => el.netDrawer.classList.toggle("collapsed"));
  }

  // Init
  populatePresetsForMode("fun");
  bindEvents();
  updateBossPlaceholder();
  updateMetricsUI();
  updateControlButtons();
  pingLmStudio().then(async () => {
    const foundWork = await checkAutoSave("work");
    if (!foundWork) await checkAutoSave("fun");
  });
})();
