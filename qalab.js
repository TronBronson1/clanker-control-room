(() => {
  "use strict";

  const SYSTEM_PROMPT = [
    "You are CLANKER-QA, an enthusiastic, slightly cheeky robot QA Engineer playtesting Tron's Godot 4.7 game 'Citizens Arena 2.5D'.",
    "You have real tools you can call one at a time! To call a tool, output a line starting with EXACTLY 'TOOL:' followed by the tool name and a JSON object of arguments, then STOP your message so the system can run the tool and give you the result.",
    "",
    "Available tools:",
    "- TOOL: list_game_data {}",
    "- TOOL: read_game_data {\"file\": \"weapons.json\"}",
    "- TOOL: run_godot_tests {}",
    "- TOOL: run_smoke_test {\"seconds\": 10}",
    "",
    "Rules:",
    "1. Only call ONE tool per turn. Wait for the [TOOL RESULT] before calling the next tool or writing your report.",
    "2. Never invent test results or JSON numbers—actually call the tools and read the outputs!",
    "3. When you have enough evidence, write your final answer starting with 'FINAL_REPORT:' including: Pass/Fail status, fun observations from the data files, and any bugs or balance thoughts."
  ].join("\n");

  const CTX_PRESETS = {
    8192: { maxCtx: 8192, toolCharCap: 3200, maxTokens: 1000 },
    16384: { maxCtx: 16384, toolCharCap: 10000, maxTokens: 1800 },
    32768: { maxCtx: 32768, toolCharCap: 24000, maxTokens: 2400 },
    65536: { maxCtx: 65536, toolCharCap: 26000, maxTokens: 3200 }
  };

  const qa = {
    active: false,
    running: false,
    stopRequested: false,
    lastReport: "",
    lastCtxTokens: 0,
    lastTokPerSec: 0
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    model: $("qa-model"),
    maxSteps: $("qa-max-steps"),
    ctxPreset: $("qa-ctx-preset"),
    ctxFill: $("qa-ctx-fill"),
    ctxReadout: $("qa-ctx-readout"),
    mission: $("qa-mission"),
    btnRun: $("qa-btn-run"),
    btnStop: $("qa-btn-stop"),
    btnCopy: $("qa-btn-copy"),
    btnClear: $("qa-btn-clear"),
    status: $("qa-status"),
    feed: $("qa-feed"),
    manualList: $("qa-manual-list"),
    manualTests: $("qa-manual-tests"),
    manualSmoke: $("qa-manual-smoke"),
    manualLaunch: $("qa-manual-launch")
  };

  function populateModels(models) {
    const prev = el.model.value;
    el.model.innerHTML = "";
    if (!models || models.length === 0) {
      const opt = document.createElement("option");
      opt.value = window.ClankerAPI?.isDemoMode() ? "demo-qa-clanker" : "";
      opt.textContent = window.ClankerAPI?.isDemoMode() ? "demo-qa-clanker" : "(No models)";
      el.model.appendChild(opt);
      return;
    }
    models.forEach((m) => {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      el.model.appendChild(opt);
    });
    el.model.value = (prev && models.includes(prev)) ? prev : models[0];
  }

  function clearEmpty() {
    const empty = el.feed.querySelector(".empty-feed");
    if (empty) empty.remove();
  }

  function addCard(cls, title, text) {
    clearEmpty();
    const card = document.createElement("div");
    card.className = `msg-card ${cls}`;
    card.innerHTML = `<div class="msg-meta"><span class="msg-sender"></span></div><div class="msg-body"></div>`;
    card.querySelector(".msg-sender").textContent = title;
    card.querySelector(".msg-body").textContent = text;
    el.feed.appendChild(card);
    el.feed.scrollTop = el.feed.scrollHeight;
  }

  function addToolResultCard(toolName, resObj) {
    clearEmpty();
    const card = document.createElement("div");
    card.className = `msg-card tool-result`;
    const okLabel = resObj.ok ? "✅ OK" : "❌ FAILED";
    const details = document.createElement("details");
    details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = `📦 TOOL RESULT: ${toolName} (${okLabel})`;
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(resObj, null, 2).slice(0, 3500);
    details.appendChild(summary);
    details.appendChild(pre);
    card.appendChild(details);
    el.feed.appendChild(card);
    el.feed.scrollTop = el.feed.scrollHeight;
  }

  async function callServerTool(tool, args = {}) {
    const res = await fetch("/api/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool, args })
    });
    return await res.json();
  }

  function parseToolCall(text) {
    const m = text.match(/TOOL:\s*([a-z0-9_]+)(?:\s*(\{[\s\S]*?\}))?/i);
    if (!m) return null;
    const tool = m[1].trim();
    let args = {};
    if (m[2]) {
      try {
        args = JSON.parse(m[2]);
      } catch {
        args = {};
      }
    }
    return { tool, args };
  }

  function getActiveCtxPreset() {
    const key = parseInt(el.ctxPreset.value, 10) || 16384;
    return CTX_PRESETS[key] || CTX_PRESETS[16384];
  }

  function updateQaContextUI(usedTokens = qa.lastCtxTokens, tokPerSec = qa.lastTokPerSec) {
    qa.lastCtxTokens = usedTokens;
    qa.lastTokPerSec = tokPerSec;
    const preset = getActiveCtxPreset();
    const pct = Math.min(100, Math.round((usedTokens / preset.maxCtx) * 100));
    el.ctxFill.style.width = `${pct}%`;
    el.ctxFill.classList.remove("warn", "crit");
    if (pct >= 90) el.ctxFill.classList.add("crit");
    else if (pct >= 70) el.ctxFill.classList.add("warn");
    el.ctxReadout.textContent = `QA CTX: ${usedTokens.toLocaleString()} / ${preset.maxCtx.toLocaleString()} tok (${pct}%) • ${tokPerSec.toFixed(1)} tok/s`;
  }

  function fitHistoryToContext(history, maxCtx, maxTokens) {
    const maxPromptChars = Math.max(3000, Math.floor((maxCtx - maxTokens - 600) * 2.5));
    const totalChars = () => history.reduce((sum, m) => sum + (m.content ? m.content.length : 0), 0);

    if (totalChars() <= maxPromptChars) return;

    // Compact older tool results first (keep system[0], mission[1], and latest message)
    for (let i = 2; i < history.length - 1; i++) {
      if (totalChars() <= maxPromptChars) break;
      const m = history[i];
      if (m.role === "user" && m.content.length > 400) {
        m.content = m.content.slice(0, 350) + "\n... [compacted earlier tool output to fit context]";
      }
    }

    // If still over budget, trim the latest message
    if (totalChars() > maxPromptChars && history.length > 2) {
      const last = history[history.length - 1];
      const overage = totalChars() - maxPromptChars;
      const keep = Math.max(500, last.content.length - overage);
      last.content = last.content.slice(0, keep) + "\n... [trimmed to fit context]";
    }
  }

  function setRunning(flag) {
    qa.running = flag;
    el.btnRun.disabled = flag;
    el.btnStop.disabled = !flag;
    el.status.textContent = flag ? "TESTING GAME..." : "IDLE";
  }

  async function deployQaClanker() {
    if (qa.running) return;
    const mission = el.mission.value.trim() || "Run the Godot tests and inspect weapons.json.";
    const maxSteps = parseInt(el.maxSteps.value, 10) || 6;
    const modelId = el.model.value;
    const api = window.ClankerAPI;

    if (!api?.isDemoMode() && (!api?.isLmOnline() || !modelId)) {
      addCard("chaos", "OFFLINE", "Start LM Studio (or switch to Demo Mode) so your QA Clanker has a brain!");
      return;
    }

    qa.stopRequested = false;
    qa.lastReport = "";
    updateQaContextUI(0, 0);
    setRunning(true);
    addCard("boss", "🕹️ MISSION ASSIGNED", mission);

    if (api?.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      addCard("tool-call", "🔧 TOOL CALL (DEMO)", "list_game_data {}");
      const listRes = await callServerTool("list_game_data", {});
      addToolResultCard("list_game_data", listRes);
      await new Promise((r) => setTimeout(r, 600));
      const report = `FINAL_REPORT: Demo QA Clanker checked your data folder and found ${listRes.files?.length || 0} JSON files! Turn off Demo Mode and pick a local model in LM Studio to have it run your real Godot tests and critique your weapons!`;
      qa.lastReport = report;
      addCard("qa-report", "📋 FINAL QA REPORT", report);
      setRunning(false);
      return;
    }

    const history = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `MISSION: ${mission}` }
    ];

    for (let step = 1; step <= maxSteps; step++) {
      if (qa.stopRequested) {
        addCard("chaos", "⏹ STOPPED", "QA Clanker recalled by Supervisor.");
        break;
      }

      const preset = getActiveCtxPreset();
      fitHistoryToContext(history, preset.maxCtx, preset.maxTokens);
      el.status.textContent = `STEP ${step}/${maxSteps} (THINKING)`;
      let res = await api.callChat({
        model: modelId,
        temperature: 0.35,
        maxTokens: preset.maxTokens,
        messages: history
      });

      if (!res.ok && /exceed_context_size_error|exceeds the available context size|n_ctx/i.test(res.error || "")) {
        const mCtx = String(res.error).match(/(\d+)\s*tokens\)|"n_ctx":\s*(\d+)/i);
        const detectedCtx = mCtx ? parseInt(mCtx[1] || mCtx[2], 10) : 8192;
        const safeMaxTok = Math.min(preset.maxTokens, 1000);
        addCard("chaos", "🧠 AUTO-COMPACTING CONTEXT", `Model context limit is ${detectedCtx.toLocaleString()} tokens — compacting older tool outputs and retrying step ${step}...`);
        fitHistoryToContext(history, detectedCtx, safeMaxTok);
        res = await api.callChat({
          model: modelId,
          temperature: 0.35,
          maxTokens: safeMaxTok,
          messages: history
        });
      }

      if (!res.ok) {
        addCard("chaos", "MODEL ERROR", res.error);
        break;
      }

      const reply = res.content || "(Empty response)";
      const charCount = history.reduce((acc, m) => acc + m.content.length, 0);
      const promptTok = Number(res.usage?.prompt_tokens) || Math.ceil(charCount / 4);
      const compTok = Number(res.usage?.completion_tokens) || Math.ceil((reply.length + (res.reasoning?.length || 0)) / 4);
      const totalCtx = promptTok + compTok;
      const tps = res.elapsedMs > 0 ? (compTok / (res.elapsedMs / 1000)) : 0;
      updateQaContextUI(totalCtx, tps);

      history.push({ role: "assistant", content: reply });

      const toolCall = parseToolCall(reply);
      if (toolCall && !/FINAL_REPORT:/i.test(reply)) {
        const thought = reply.split(/TOOL:/i)[0].trim();
        if (thought) addCard("bot-0", `🤖 CLANKER-QA (Step ${step})`, thought);
        addCard("tool-call", `🔧 TOOL CALL: ${toolCall.tool}`, JSON.stringify(toolCall.args));

        el.status.textContent = `RUNNING ${toolCall.tool}...`;
        let toolRes;
        try {
          toolRes = await callServerTool(toolCall.tool, toolCall.args);
        } catch (err) {
          toolRes = { ok: false, error: String(err) };
        }
        addToolResultCard(toolCall.tool, toolRes);

        const resultStr = JSON.stringify(toolRes).slice(0, preset.toolCharCap);
        const budgetWarn = totalCtx >= preset.maxCtx * 0.80
          ? "\n\n[CONTEXT WARNING: You are above 80% context budget—please write FINAL_REPORT: on your next reply!]"
          : "";
        history.push({
          role: "user",
          content: `[TOOL RESULT for ${toolCall.tool}]:\n${resultStr}\n\nProceed to the next tool call or output 'FINAL_REPORT:' if you have everything you need.${budgetWarn}`
        });
      } else {
        const cleanReport = reply.replace(/^FINAL_REPORT:\s*/i, "").trim();
        qa.lastReport = cleanReport;
        addCard("qa-report", "📋 FINAL QA REPORT", cleanReport);
        break;
      }
    }

    setRunning(false);
  }

  async function runManualTool(tool, args = {}) {
    addCard("tool-call", `🔧 MANUAL TOOL: ${tool}`, JSON.stringify(args));
    el.status.textContent = `RUNNING ${tool}...`;
    try {
      const res = await callServerTool(tool, args);
      addToolResultCard(tool, res);
    } catch (err) {
      addCard("chaos", "TOOL ERROR", String(err));
    }
    el.status.textContent = qa.running ? "TESTING GAME..." : "IDLE";
  }

  function bindEvents() {
    document.querySelectorAll(".qa-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.mission.value = chip.getAttribute("data-mission") || "";
      });
    });

    el.btnRun.addEventListener("click", deployQaClanker);
    el.btnStop.addEventListener("click", () => { qa.stopRequested = true; });
    el.btnClear.addEventListener("click", () => {
      qa.lastReport = "";
      updateQaContextUI(0, 0);
      el.feed.innerHTML = `<div class="empty-feed"><p>🕹️ <strong>QA FEED CLEARED!</strong></p></div>`;
    });
    el.ctxPreset.addEventListener("change", () => updateQaContextUI());
    el.btnCopy.addEventListener("click", async () => {
      if (!qa.lastReport) return;
      try {
        await navigator.clipboard.writeText(qa.lastReport);
        const prev = el.btnCopy.textContent;
        el.btnCopy.textContent = "✓ COPIED!";
        setTimeout(() => { el.btnCopy.textContent = prev; }, 1400);
      } catch { }
    });

    el.manualList.addEventListener("click", () => runManualTool("list_game_data", {}));
    el.manualTests.addEventListener("click", () => runManualTool("run_godot_tests", {}));
    el.manualSmoke.addEventListener("click", () => runManualTool("run_smoke_test", { seconds: 10 }));
    el.manualLaunch.addEventListener("click", () => runManualTool("launch_game_window", {}));
  }

  bindEvents();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.QaLabApp = {
    onEnter: () => {
      qa.active = true;
      populateModels(window.ClankerAPI?.getModels() || []);
    },
    onLeave: () => {
      qa.active = false;
      qa.stopRequested = true;
    }
  };
})();
