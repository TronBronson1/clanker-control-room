(() => {
  "use strict";

  const tt = {
    active: false,
    busy: false
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    model: $("tt-model"),
    maxTok: $("tt-max-tok"),
    prompt: $("tt-prompt"),
    btnRun: $("tt-btn-run"),
    btnCompare: $("tt-btn-compare"),
    btnClear: $("tt-btn-clear"),
    spiralBadge: $("tt-spiral-badge"),
    statsBadge: $("tt-stats-badge"),
    brainBox: $("tt-brain-box"),
    speechBox: $("tt-speech-box"),
    compareBox: $("tt-compare-box"),
    compareHead: $("tt-compare-head"),
    compareText: $("tt-compare-text")
  };

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (!api?.fillModelSelect) return;
    api.fillModelSelect(el.model, models, 0, "demo-thinker-4b");
    if (models && models.length > 0) {
      const thinker = models.find((m) => /gemma-4|qwen3|qwen4|deepseek|gpt-oss/i.test(m));
      if (thinker) el.model.value = thinker;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightPivots(rawText) {
    const safe = escapeHtml(rawText);
    let count = 0;
    const html = safe.replace(/\b(Wait|Hold on|Actually|Let me check|Oops|Hmm|No, wait|Oh!)\b/gi, (m) => {
      count += 1;
      return `<span class="tt-pivot">${m}</span>`;
    });
    return { html, count };
  }

  function setBusy(flag) {
    tt.busy = flag;
    el.btnRun.disabled = flag;
    el.btnCompare.disabled = flag;
  }

  async function runThinkTank(compareOff = false) {
    if (tt.busy) return;
    const promptText = el.prompt.value.trim();
    if (!promptText) return;

    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && (!api?.isLmOnline() || !el.model.value)) {
      el.brainBox.textContent = "Start LM Studio (or enable Demo Mode) first!";
      return;
    }

    setBusy(true);
    el.compareBox.classList.add("hidden");
    el.spiralBadge.textContent = "🌀 THINKING...";
    el.statsBadge.textContent = "THINKING...";
    el.brainBox.innerHTML = `<span style="color:var(--text-dim)">⏳ Watching its internal scratchpad...</span>`;
    el.speechBox.innerHTML = `<span style="color:var(--text-dim)">Waiting for final answer...</span>`;

    const maxTok = parseInt(el.maxTok.value, 10) || 1800;
    let reasoning = "";
    let content = "";
    let elapsedMs = 0;

    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 750));
      elapsedMs = 750;
      reasoning = `Okay, the user wants me to explain a toaster without using the letter 'E'.\nLet me try: "This machine warms sliced bread..."\nWait! "machine" has an E! "sliced" has an E! "bread" has an E!\nHold on, let me check every word carefully.\n"A hot box browns crisp loaf cuts." -> A (ok), hot (ok), box (ok), browns (ok), crisp (ok), loaf (ok), cuts (ok).\nLet me check again: no 'e' in any of those! Oops, should I add "using glowing coils"? Wait — "coils" is ok, "glowing" is ok, "using" is ok!`;
      content = `A hot box browns crisp loaf cuts using glowing coils!`;
    } else {
      const res = await api.callChat({
        model: el.model.value,
        temperature: 0.7,
        maxTokens: maxTok,
        disableThinking: false,
        messages: [
          { role: "user", content: promptText }
        ]
      });
      elapsedMs = res.elapsedMs || 0;
      if (!res.ok) {
        el.brainBox.textContent = `Error: ${res.error}`;
        el.speechBox.textContent = "";
        setBusy(false);
        return;
      }
      reasoning = res.reasoning || "";
      content = res.content || "(Ran out of max_tokens while thinking!)";
    }

    if (reasoning) {
      const { html, count } = highlightPivots(reasoning);
      el.brainBox.innerHTML = html;
      const tier = count >= 6 ? "🤯 FULL GALAXY BRAIN!" : count >= 2 ? "🤔 OVERTHINKING" : "😌 CHILL";
      el.spiralBadge.textContent = `🌀 ${count} PIVOT${count === 1 ? "" : "S"} • ${tier}`;
    } else {
      el.brainBox.innerHTML = `<span style="color:var(--text-dim)">(This model did not output a separate reasoning_content scratchpad—try a Gemma 4, Qwen 3/4, or GPT-OSS model to see inside its brain!)</span>`;
      el.spiralBadge.textContent = "🌀 NO SCRATCHPAD";
    }

    el.speechBox.textContent = content;
    el.statsBadge.textContent = `${(elapsedMs / 1000).toFixed(2)}s`;

    if (compareOff) {
      el.compareBox.classList.remove("hidden");
      el.compareHead.textContent = "⚡ WITH THINKING TURNED OFF (RUNNING...)";
      el.compareText.textContent = "...";

      if (api.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 150));
        el.compareHead.textContent = "⚡ WITH THINKING TURNED OFF (0.15s — FAST BUT SLIPPED UP!):";
        el.compareText.textContent = "A toaster heats up bread slices until they are crispy! (Oops—used 5 E's!)";
      } else {
        const resOff = await api.callChat({
          model: el.model.value,
          temperature: 0.7,
          maxTokens: 350,
          disableThinking: true,
          messages: [
            { role: "user", content: promptText }
          ]
        });
        el.compareHead.textContent = `⚡ WITH THINKING TURNED OFF (${((resOff.elapsedMs || 0) / 1000).toFixed(2)}s):`;
        el.compareText.textContent = resOff.ok ? resOff.content : `Error: ${resOff.error}`;
      }
    }

    setBusy(false);
  }

  function bindEvents() {
    document.querySelectorAll(".tt-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.prompt.value = chip.getAttribute("data-prompt") || "";
      });
    });
    el.btnRun.addEventListener("click", () => runThinkTank(false));
    el.btnCompare.addEventListener("click", () => runThinkTank(true));
    el.btnClear.addEventListener("click", () => {
      el.spiralBadge.textContent = "🌀 0 PIVOTS • READY";
      el.statsBadge.textContent = "IDLE";
      el.brainBox.innerHTML = `<span style="color:var(--text-dim)">Cleared! Pick a trick prompt above.</span>`;
      el.speechBox.innerHTML = `<span style="color:var(--text-dim)">Waiting...</span>`;
      el.compareBox.classList.add("hidden");
    });
  }

  bindEvents();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.ThinkTankApp = {
    onEnter: () => {
      tt.active = true;
      populateModels(window.ClankerAPI?.getModels() || []);
    },
    onLeave: () => {
      tt.active = false;
    }
  };
})();
