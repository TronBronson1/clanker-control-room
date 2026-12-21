(() => {
  "use strict";

  const PRESET_FILES = {
    weapons: ["weapons.json"],
    weapons_relics: ["weapons.json", "relics.json"],
    spells_mods: ["spells.json", "mods.json"],
    bosses_waves: ["bosses.json", "waves.json"],
    units_elites: ["units.json", "elites.json"]
  };

  const CTX_CHAR_CAPS = {
    8192: 3800,
    16384: 9500,
    32768: 20000
  };

  const AUDITORS = [
    {
      key: "minmax",
      label: "⚡ MIN-MAXER (OP HUNTER)",
      name: "META-4B",
      prompt: "You are a ruthless Min-Maxer ARPG player. Using ONLY the exact numbers in the provided Math Summary and JSON, identify the top 2-3 most overpowered items or broken combos and explain why in 3-4 crisp bullet points."
    },
    {
      key: "casual",
      label: "🛡️ TRAP & FEEL HUNTER",
      name: "FAIR-4B",
      prompt: "You are a Balance & Game-Feel Tester. Identify any underpowered trap items, awkward cooldowns, or punishing spikes based strictly on the provided numbers. Give 3-4 crisp bullet points."
    },
    {
      key: "drift",
      label: "🔍 _WHY DRIFT CHECKER",
      name: "DRIFT-4B",
      prompt: "You are a Documentation & Data Integrity Auditor. Compare '_why' / '_note' comments against the actual numeric fields (damage, cooldown, pellets, hp, etc.) and list any contradictions or stale comments in 3-4 crisp bullet points."
    },
    {
      key: "synergy",
      label: "🎯 SYNERGY DESIGNER",
      name: "SYN-4B",
      prompt: "You are a Roguelite Synergy Designer (inspired by Crab Champions). Spot overlapping item roles or missing fun synergies in the data and suggest 2-3 high-impact tweaks in 3-4 crisp bullet points."
    }
  ];

  const bal = {
    active: false,
    busy: false,
    lastReportMd: "",
    auditors: []
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    leadModel: $("bal-lead-model"),
    btnSync: $("bal-btn-sync"),
    preset: $("bal-preset"),
    customFile: $("bal-custom-file"),
    ctx: $("bal-ctx"),
    parallel: $("bal-parallel"),
    focus: $("bal-focus"),
    btnPreview: $("bal-btn-preview"),
    btnRun: $("bal-btn-run"),
    btnExport: $("bal-btn-export"),
    btnCopy: $("bal-btn-copy"),
    btnClear: $("bal-btn-clear"),
    auditorsGrid: $("bal-auditors"),
    statusBadge: $("bal-status-badge"),
    mathPanel: $("bal-math-panel"),
    mathContent: $("bal-math-content"),
    log: $("bal-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.leadModel, models, 0, "demo-12b-balance-lead");
      bal.auditors.forEach((a, idx) => api.fillModelSelect(a.modelSel, models, idx + 1, `demo-4b-${a.key}`));
    }
  }

  async function callServerTool(tool, args = {}) {
    const res = await fetch("/api/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool, args })
    });
    return await res.json();
  }

  async function loadCustomFileList() {
    if (el.customFile.options.length > 0) return;
    try {
      const res = await callServerTool("list_game_data", {});
      if (res.ok && Array.isArray(res.files)) {
        el.customFile.innerHTML = "";
        res.files.forEach((f) => {
          const opt = document.createElement("option");
          opt.value = f;
          opt.textContent = f;
          el.customFile.appendChild(opt);
        });
      }
    } catch { }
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

  function buildAuditors() {
    el.auditorsGrid.innerHTML = "";
    bal.auditors = AUDITORS.map((def, idx) => {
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
      el.auditorsGrid.appendChild(card);

      return { ...def, idx, nameInput, modelSel, cardEl: card, statusEl };
    });
    populateModels(getModels());
  }

  // Deterministic math pre-pass so models never hallucinate DPS calculations
  function analyzeLoadedFiles(fileMap) {
    const htmlParts = [];
    const textParts = [];

    for (const [filename, raw] of Object.entries(fileMap)) {
      let parsed = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        textParts.push(`### ${filename}\n(Could not parse JSON cleanly; raw length ${raw.length} chars)`);
        continue;
      }

      if (filename === "weapons.json" && parsed.weapons) {
        const rows = [];
        for (const [id, w] of Object.entries(parsed.weapons)) {
          if (typeof w !== "object" || !w) continue;
          const dmg = Number(w.damage) || 0;
          const pellets = Number(w.pellets) || 1;
          const cd = Number(w.attack_cooldown) || 1;
          const burst = dmg * pellets;
          const dps = cd > 0 ? burst / cd : 0;
          const flag = dps > 46 ? "HIGH (>46)" : dps < 34 ? "LOW (<34)" : "OK";
          rows.push({
            id,
            name: w.display_name || id,
            dmg,
            pellets,
            cd,
            burst: burst.toFixed(1),
            dps: dps.toFixed(1),
            range: w.range || "-",
            flag,
            whyDps: w._why?.dps || w._why || ""
          });
        }

        let tbl = `<table class="bal-table"><thead><tr><th>Weapon</th><th>Dmg×Pel</th><th>CD</th><th>Burst</th><th>DPS</th><th>Band (34–46)</th></tr></thead><tbody>`;
        const mdLines = ["### weapons.json — Exact DPS Table (Target ~40 ±15% = 34–46 DPS)", "| Weapon | Dmg×Pel | CD | Burst | DPS | Flag | _why.dps |", "| --- | --- | ---: | ---: | ---: | --- | --- |"];
        rows.forEach((r) => {
          const cls = r.flag.startsWith("HIGH") ? "outlier-high" : r.flag.startsWith("LOW") ? "outlier-low" : "";
          tbl += `<tr class="${cls}"><td>${r.name} (<code>${r.id}</code>)</td><td>${r.dmg}×${r.pellets}</td><td>${r.cd}s</td><td>${r.burst}</td><td>${r.dps}</td><td>${r.flag}</td></tr>`;
          mdLines.push(`| ${r.id} | ${r.dmg}×${r.pellets} | ${r.cd}s | ${r.burst} | ${r.dps} | ${r.flag} | ${String(r.whyDps).slice(0, 90)} |`);
        });
        tbl += "</tbody></table>";
        htmlParts.push(tbl);
        textParts.push(mdLines.join("\n"));
      } else {
        const keys = Object.keys(parsed).filter((k) => !k.startsWith("_"));
        textParts.push(`### ${filename}\nTop-level keys (${keys.length}): ${keys.join(", ")}\n_note: ${parsed._note || "none"}`);
      }
    }

    return {
      html: htmlParts.join("") || `<div style="color:var(--text-dim)">Loaded ${Object.keys(fileMap).join(", ")} (no weapon DPS table needed).</div>`,
      summaryText: textParts.join("\n\n")
    };
  }

  async function fetchPresetFiles() {
    let files = PRESET_FILES[el.preset.value];
    if (el.preset.value === "custom") {
      files = el.customFile.value ? [el.customFile.value] : ["weapons.json"];
    }
    const fileMap = {};
    for (const f of files) {
      const res = await callServerTool("read_game_data", { file: f });
      if (res.ok && res.content) {
        fileMap[f] = res.content;
      }
    }
    return fileMap;
  }

  async function previewMathTable() {
    el.statusBadge.textContent = "COMPUTING MATH...";
    const fileMap = await fetchPresetFiles();
    const analysis = analyzeLoadedFiles(fileMap);
    el.mathContent.innerHTML = analysis.html;
    el.mathPanel.classList.remove("hidden");
    el.mathPanel.open = true;
    el.statusBadge.textContent = "MATH READY";
    return { fileMap, analysis };
  }

  function buildDataPromptContext(fileMap, analysis) {
    const ctxKey = parseInt(el.ctx.value, 10) || 16384;
    const cap = CTX_CHAR_CAPS[ctxKey] || 9500;
    const rawCombined = Object.entries(fileMap)
      .map(([name, body]) => `=== ${name} ===\n${body}`)
      .join("\n\n")
      .slice(0, cap);

    return `${analysis.summaryText}\n\n=== RAW DATA EXCERPT (capped to ${cap} chars) ===\n${rawCombined}`;
  }

  async function runAuditor(a, dataContext, focusNote) {
    const api = window.ClankerAPI;
    const name = a.nameInput.value.trim() || a.name;
    a.cardEl.classList.add("speaking");
    a.statusEl.textContent = "AUDITING...";

    let report = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 450 + Math.random() * 350));
      report = `[DEMO ${a.label}] Checked the math table: 'scatter' is running at 52.3 DPS (above the 34–46 DPS band) while its _why note still says 40.0 DPS!`;
    } else {
      const res = await api.callChat({
        model: a.modelSel.value,
        temperature: 0.35,
        maxTokens: 650,
        messages: [
          { role: "system", content: a.prompt },
          { role: "user", content: `FOCUS: ${focusNote || "General balance, _why drift, and synergy audit."}\n\n${dataContext}` }
        ]
      });
      report = res.ok ? (res.content || "(No findings)") : `(Error: ${res.error})`;
    }

    a.cardEl.classList.remove("speaking");
    a.statusEl.textContent = "DONE";
    addLog(a.idx % 2 === 0 ? "bot-0" : "bot-1", `${a.label} (${name})`, report);
    return { label: a.label, name, report };
  }

  async function runFullAudit() {
    if (bal.busy) return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      return;
    }

    bal.busy = true;
    el.btnRun.disabled = true;
    el.statusBadge.textContent = "LOADING DATA...";

    const { fileMap, analysis } = await previewMathTable();
    const dataContext = buildDataPromptContext(fileMap, analysis);
    const focusNote = el.focus.value.trim();

    addLog("boss", `📊 AUDIT STARTED (${Object.keys(fileMap).join(" + ")})`, focusNote || "Full balance, synergy, and _why drift audit.");
    el.statusBadge.textContent = el.parallel.checked ? "4B AUDITORS (PARALLEL)..." : "4B AUDITORS...";

    let findings = [];
    if (el.parallel.checked) {
      findings = await Promise.all(bal.auditors.map((a) => runAuditor(a, dataContext, focusNote)));
    } else {
      for (const a of bal.auditors) {
        findings.push(await runAuditor(a, dataContext, focusNote));
      }
    }

    el.statusBadge.textContent = "12B LEAD SYNTHESIZING...";
    let finalPatch = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      finalPatch = `### BALANCE HEALTH: B+\n- **BUG / DRIFT:** Update \`scatter\` \`_why.dps\` or lower damage from \`6.8\` to \`5.2\` to match 40.0 DPS.\n- **SYNERGY:** Great spread across burst vs sustained weapons.`;
    } else {
      const specialistText = findings.map((f) => `### ${f.label} (${f.name})\n${f.report}`).join("\n\n");
      const res = await api.callChat({
        model: el.leadModel.value,
        temperature: 0.35,
        maxTokens: 1600,
        messages: [
          {
            role: "system",
            content: "You are the 12B Lead Balance Designer for 'Citizens Arena 2.5D'. Synthesize the exact Math Summary and your 4 specialist auditors' findings into a crisp, actionable Balance Patch Proposal with: 1) Overall Health Grade, 2) Top OP / UP Outliers, 3) _why Comment Drift Fixes, and 4) Exact JSON Field Tweaks."
          },
          {
            role: "user",
            content: `FILES: ${Object.keys(fileMap).join(", ")}\nFOCUS: ${focusNote || "General audit"}\n\n${analysis.summaryText}\n\nSPECIALIST REPORTS:\n${specialistText}`
          }
        ]
      });
      finalPatch = res.ok ? (res.content || "(Lead Designer timed out)") : `(Error: ${res.error})`;
    }

    bal.lastReportMd = [
      `# CITIZENS ARENA 2.5D — BALANCE & SYNERGY AUDIT`,
      `- **Date**: ${new Date().toISOString()}`,
      `- **Files**: ${Object.keys(fileMap).join(", ")}`,
      "",
      analysis.summaryText,
      "",
      "## 12B LEAD BALANCE DESIGNER SYNTHESIS",
      finalPatch,
      "",
      "## SPECIALIST REPORTS",
      ...findings.map((f) => `### ${f.label} (${f.name})\n${f.report}\n`)
    ].join("\n");

    addLog("qa-report", "📊 12B BALANCE PATCH PROPOSAL", finalPatch);
    el.statusBadge.textContent = "AUDIT COMPLETE";
    bal.busy = false;
    el.btnRun.disabled = false;
  }

  function bindEvents() {
    el.preset.addEventListener("change", async () => {
      const isCustom = el.preset.value === "custom";
      el.customFile.classList.toggle("hidden", !isCustom);
      if (isCustom) await loadCustomFileList();
    });
    el.btnPreview.addEventListener("click", previewMathTable);
    el.btnRun.addEventListener("click", runFullAudit);
    el.btnSync.addEventListener("click", () => {
      const m = bal.auditors[0]?.modelSel?.value;
      if (!m) return;
      bal.auditors.forEach((a) => { a.modelSel.value = m; });
    });
    el.btnClear.addEventListener("click", () => {
      bal.lastReportMd = "";
      el.mathPanel.classList.add("hidden");
      el.statusBadge.textContent = "READY";
      el.log.innerHTML = `<div class="empty-feed"><p>📊 <strong>AUDIT LOG CLEARED!</strong></p></div>`;
    });
    el.btnCopy.addEventListener("click", async () => {
      if (!bal.lastReportMd) return;
      try {
        await navigator.clipboard.writeText(bal.lastReportMd);
        const prev = el.btnCopy.textContent;
        el.btnCopy.textContent = "✓ COPIED!";
        setTimeout(() => { el.btnCopy.textContent = prev; }, 1400);
      } catch { }
    });
    el.btnExport.addEventListener("click", () => {
      if (!bal.lastReportMd) return;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const blob = new Blob([bal.lastReportMd], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `clanker_balance_audit_${stamp}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  bindEvents();
  buildAuditors();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.BalanceApp = {
    onEnter: () => {
      bal.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      bal.active = false;
    }
  };
})();
