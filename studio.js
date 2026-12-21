(() => {
  "use strict";

  const PROJECT_BRIEFS = {
    pong: "Classic Neon Pong: player left paddle (W/S or Up/Down arrows) vs smart AI right paddle, glowing ball, score to 5, restart button on win, dark sci-fi style.",
    snake: "Cyber Neon Snake: arrow keys / WASD movement, glowing food pellets, score counter, speed-up per food, game-over screen with Space/Click to restart.",
    breakout: "Neon Brick Breaker: mouse or A/D paddle, bouncing ball, 4 rows of colorful bricks, score & 3 lives, win/lose restart button.",
    asteroids: "Asteroid Dodger: move ship with WASD/arrows or mouse, dodge falling neon asteroids, survive for high score, restart on hit.",
    custom: "A fun, tight, 1-screen arcade micro-game with clear keyboard/mouse controls, score counter, and restart button."
  };

  const DESKS = [
    { key: "designer", label: "🎨 GAME DESIGNER", defIdx: 0 },
    { key: "programmer", label: "💻 PROGRAMMER", defIdx: 1 },
    { key: "qa", label: "🔍 QA REVIEWER", defIdx: 0 },
    { key: "release", label: "🚀 RELEASE LEAD", defIdx: 0 }
  ];

  const DEMO_PONG_V1 = `<!DOCTYPE html><html><head><style>body{margin:0;background:#04080f;color:#e2f1ff;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}canvas{border:2px solid #38f2ff;background:#060d18}</style></head><body><div id="hud">W/S or Arrows to Move • Score to 5</div><canvas id="c" width="500" height="300"></canvas><script>const c=document.getElementById('c'),x=c.getContext('2d');let p1=110,p2=110,bx=250,by=150,vx=4,vy=3,s1=0,s2=0,k={};onkeydown=e=>k[e.code]=1;onkeyup=e=>k[e.code]=0;function loop(){if(k.KeyW||k.ArrowUp)p1=Math.max(0,p1-5);if(k.KeyS||k.ArrowDown)p1=Math.min(230,p1+5);p2+=(by-(p2+35))*0.09;bx+=vx;by+=vy;if(by<8||by>292)vy*=-1;if(bx<24&&by>p1&&by<p1+70)vx=Math.abs(vx)*1.04;if(bx>476&&by>p2&&by<p2+70)vx=-Math.abs(vx)*1.04;if(bx<0){s2++;bx=250;by=150;vx=4}if(bx>500){s1++;bx=250;by=150;vx=-4}x.fillStyle='#060d18';x.fillRect(0,0,500,300);x.fillStyle='#38f2ff';x.fillRect(12,p1,10,70);x.fillStyle='#ffae38';x.fillRect(478,p2,10,70);x.fillStyle='#a3e635';x.beginPath();x.arc(bx,by,7,0,7);x.fill();x.font='24px monospace';x.fillText(s1+' : '+s2,215,34);requestAnimationFrame(loop)}loop();</script></body></html>`;

  const DEMO_PONG_V2 = `<!DOCTYPE html><html><head><style>body{margin:0;background:#04080f;color:#e2f1ff;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}canvas{border:2px solid #38f2ff;box-shadow:0 0 18px #38f2ff44;background:#050b14}</style></head><body><div style="margin-bottom:4px;font-size:12px">NEON PONG v2 (QA POLISHED) • W/S or ↑/↓</div><canvas id="c" width="500" height="300"></canvas><script>const c=document.getElementById('c'),x=c.getContext('2d');let p1=110,p2=110,bx=250,by=150,vx=4,vy=3,s1=0,s2=0,k={},tr=[];onkeydown=e=>k[e.code]=1;onkeyup=e=>k[e.code]=0;function loop(){if(k.KeyW||k.ArrowUp)p1=Math.max(0,p1-5.5);if(k.KeyS||k.ArrowDown)p1=Math.min(230,p1+5.5);p2=Math.max(0,Math.min(230,p2+(by-(p2+35))*0.1));tr.push({bx,by});if(tr.length>10)tr.shift();bx+=vx;by+=vy;if(by<8||by>292)vy*=-1;if(bx<24&&by>p1&&by<p1+70){vx=Math.abs(vx)*1.05;vy+=((by-(p1+35))/35)*1.5}if(bx>476&&by>p2&&by<p2+70){vx=-Math.abs(vx)*1.05}if(bx<0){s2++;bx=250;by=150;vx=4;vy=3}if(bx>500){s1++;bx=250;by=150;vx=-4;vy=3}x.fillStyle='#050b14';x.fillRect(0,0,500,300);x.strokeStyle='#1d3552';x.setLineDash([6,6]);x.beginPath();x.moveTo(250,0);x.lineTo(250,300);x.stroke();x.setLineDash([]);tr.forEach((t,i)=>{x.fillStyle='rgba(163,230,53,'+(i/15)+')';x.beginPath();x.arc(t.bx,t.by,6,0,7);x.fill()});x.fillStyle='#38f2ff';x.fillRect(12,p1,10,70);x.fillStyle='#ffae38';x.fillRect(478,p2,10,70);x.fillStyle='#d9f99d';x.beginPath();x.arc(bx,by,7,0,7);x.fill();x.font='bold 24px monospace';x.fillStyle='#e2f1ff';x.fillText(s1+'  :  '+s2,208,34);requestAnimationFrame(loop)}loop();</script></body></html>`;

  const st = {
    active: false,
    running: false,
    stopRequested: false,
    desks: [],
    versions: [], // { label, html }
    activeVerIdx: -1,
    runtimeErrors: [],
    lastSpec: ""
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    project: $("st-project"),
    iters: $("st-iters"),
    brief: $("st-brief"),
    btnSync: $("st-btn-sync"),
    btnRun: $("st-btn-run"),
    btnStop: $("st-btn-stop"),
    btnDownload: $("st-btn-download"),
    btnReset: $("st-btn-reset"),
    teamGrid: $("st-team"),
    versionsBar: $("st-versions"),
    errPill: $("st-err-pill"),
    btnReload: $("st-btn-reload"),
    previewFrame: $("st-preview-frame"),
    iterForm: $("st-iter-form"),
    iterInput: $("st-iter-input"),
    btnIter: $("st-btn-iter"),
    statusBadge: $("st-status-badge"),
    log: $("st-log")
  };

  function getModels() {
    return window.ClankerAPI?.getModels() || [];
  }

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      st.desks.forEach((d) => api.fillModelSelect(d.modelSel, models, d.defIdx, `demo-${d.key}`));
    }
  }

  function buildDesks() {
    el.teamGrid.innerHTML = "";
    st.desks = DESKS.map((def) => {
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
    const d = st.desks[idx];
    if (!d) return;
    d.cardEl.classList.remove("working", "done", "fix-needed");
    if (mode) d.cardEl.classList.add(mode);
    d.statusEl.textContent = label || "IDLE";
  }

  function addLog(cls, title, text, codeSnippet = "") {
    const empty = el.log.querySelector(".empty-feed");
    if (empty) empty.remove();
    const card = document.createElement("div");
    card.className = `msg-card ${cls}`;
    const meta = document.createElement("div");
    meta.className = "msg-meta";
    const sender = document.createElement("span");
    sender.className = "msg-sender";
    sender.textContent = title;
    meta.appendChild(sender);
    card.appendChild(meta);

    if (text) {
      const body = document.createElement("div");
      body.className = "msg-body";
      body.textContent = text;
      card.appendChild(body);
    }
    if (codeSnippet) {
      const details = document.createElement("details");
      details.className = "thinking-box";
      const summary = document.createElement("summary");
      summary.textContent = `💻 View Generated HTML (${codeSnippet.length.toLocaleString()} chars)`;
      const pre = document.createElement("pre");
      pre.textContent = codeSnippet;
      details.appendChild(summary);
      details.appendChild(pre);
      card.appendChild(details);
    }
    el.log.appendChild(card);
    el.log.scrollTop = el.log.scrollHeight;
  }

  function updateErrPill() {
    const n = st.runtimeErrors.length;
    el.errPill.textContent = n === 0 ? "🟢 0 JS ERRORS" : `🔴 ${n} JS ERROR${n === 1 ? "" : "S"}`;
    el.errPill.className = `st-err-pill ${n === 0 ? "ok" : "bad"}`;
  }

  // Injects an error-reporting hook into the iframe HTML so QA can see real runtime crashes
  function injectErrorBridge(html) {
    const hook = `<script>window.onerror=function(m,s,l){parent.postMessage({type:"clanker-studio-err",message:String(m)+" (line "+l+")"},"*");};window.onunhandledrejection=function(e){parent.postMessage({type:"clanker-studio-err",message:"Promise: "+String(e.reason)},"*");};<\/script>`;
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head[^>]*>/i, (m) => `${m}\n${hook}`);
    }
    return `${hook}\n${html}`;
  }

  function loadBuildIntoPreview(idx) {
    const ver = st.versions[idx];
    if (!ver) return;
    st.activeVerIdx = idx;
    st.runtimeErrors = [];
    updateErrPill();
    el.previewFrame.srcdoc = injectErrorBridge(ver.html);
    renderVersionTabs();
  }

  function renderVersionTabs() {
    el.versionsBar.innerHTML = "";
    if (st.versions.length === 0) {
      el.versionsBar.innerHTML = `<span class="st-ver-empty">No build yet — click ▶ BUILD GAME!</span>`;
      return;
    }
    st.versions.forEach((v, idx) => {
      const btn = document.createElement("button");
      btn.className = `btn btn-sm st-version-btn ${idx === st.activeVerIdx ? "active" : ""}`;
      btn.textContent = v.label;
      btn.addEventListener("click", () => loadBuildIntoPreview(idx));
      el.versionsBar.appendChild(btn);
    });
  }

  function extractHtmlCode(raw) {
    if (!raw) return "";
    let cleaned = raw.trim();
    const fence = cleaned.match(/```(?:html)?\s*([\s\S]*?)```/i);
    if (fence) cleaned = fence[1].trim();
    const docStart = cleaned.search(/<!doctype html|<html/i);
    if (docStart >= 0) cleaned = cleaned.slice(docStart);
    const docEnd = cleaned.search(/<\/html>/i);
    if (docEnd >= 0) cleaned = cleaned.slice(0, docEnd + 7);
    return cleaned.trim();
  }

  function setRunning(flag) {
    st.running = flag;
    el.btnRun.disabled = flag;
    el.btnIter.disabled = flag;
    el.btnStop.disabled = !flag;
    el.statusBadge.textContent = flag ? "BUILDING..." : "IDLE";
  }

  async function runStudioPipeline() {
    if (st.running) return;
    const api = window.ClankerAPI;
    if (!api?.isDemoMode() && !api?.isLmOnline()) {
      addLog("chaos", "OFFLINE", "Start LM Studio or enable Demo Mode first!");
      return;
    }

    st.stopRequested = false;
    st.versions = [];
    st.activeVerIdx = -1;
    st.runtimeErrors = [];
    updateErrPill();
    renderVersionTabs();
    DESKS.forEach((_, i) => setDeskState(i, "", "IDLE"));
    setRunning(true);

    const baseBrief = PROJECT_BRIEFS[el.project.value] || PROJECT_BRIEFS.custom;
    const twist = el.brief.value.trim();
    const fullBrief = twist ? `${baseBrief}\nEXTRA TWIST: ${twist}` : baseBrief;
    const targetIters = parseInt(el.iters.value, 10) || 2;

    addLog("boss", "🎬 STUDIO KICKOFF", fullBrief);

    // 1. DESIGNER
    setDeskState(0, "working", "DESIGNING...");
    el.statusBadge.textContent = "DESIGNER SPEC...";
    let spec = "";
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      spec = `MINI-SPEC (Neon Pong):\n- 500x300 dark canvas, cyan left paddle (W/S or Arrows), amber AI right paddle.\n- Done When: 1) Both paddles move smoothly, 2) Ball bounces & speeds up, 3) Score updates cleanly, 4) Zero JS errors.`;
    } else {
      const res = await api.callChat({
        model: st.desks[0].modelSel.value,
        temperature: 0.5,
        maxTokens: 700,
        messages: [
          { role: "system", content: "You are a concise Lead Game Designer. Write a short, buildable HTML5 Canvas Mini-Spec (max 180 words): 1) Controls, 2) Canvas size (500x300), 3) Core Loop & Scoring, 4) 4-item 'Done When' QA checklist." },
          { role: "user", content: `Create the Mini-Spec for:\n${fullBrief}` }
        ]
      });
      if (!res.ok) { addLog("chaos", "DESIGNER ERROR", res.error); setRunning(false); return; }
      spec = res.content;
    }
    st.lastSpec = spec;
    setDeskState(0, "done", "SPEC READY");
    addLog("bot-0", "🎨 GAME DESIGNER — MINI-SPEC", spec);

    if (st.stopRequested) { setRunning(false); return; }

    // 2. PROGRAMMER + 3. QA LOOP
    let currentHtml = "";
    for (let iter = 1; iter <= targetIters; iter++) {
      if (st.stopRequested) break;
      const verLabel = `v${iter}`;
      setDeskState(1, "working", `CODING ${verLabel}...`);
      el.statusBadge.textContent = `PROGRAMMER (${verLabel})...`;

      if (api.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 750));
        currentHtml = iter === 1 ? DEMO_PONG_V1 : DEMO_PONG_V2;
      } else {
        const promptMsg = iter === 1
          ? `Build this HTML5 game in a SINGLE self-contained HTML file (<!DOCTYPE html> ... </html>) with inline <style> and <script>. Make canvas 500x300, dark neon theme, zero external assets, and NO syntax errors.\n\nSPEC:\n${spec}`
          : `Fix ALL issues from QA and upgrade the game to ${verLabel}. Output ONLY the complete updated single-file HTML (<!DOCTYPE html>...</html>).\n\nQA FEEDBACK:\n${st.lastQaFeedback}\n\nCURRENT HTML:\n${currentHtml}`;
        const res = await api.callChat({
          model: st.desks[1].modelSel.value,
          temperature: 0.35,
          maxTokens: 3400,
          messages: [
            { role: "system", content: "You are an expert HTML5 Canvas Game Programmer. Output ONLY valid, complete, self-contained HTML5 code starting with <!DOCTYPE html> and ending with </html>. No extra chatter." },
            { role: "user", content: promptMsg }
          ]
        });
        if (!res.ok) { addLog("chaos", "PROGRAMMER ERROR", res.error); break; }
        currentHtml = extractHtmlCode(res.content);
      }

      if (!currentHtml || !/<canvas/i.test(currentHtml)) {
        addLog("chaos", `💻 PROGRAMMER (${verLabel})`, "Did not return valid HTML5 canvas code—stopping.");
        setDeskState(1, "fix-needed", "BAD OUTPUT");
        break;
      }

      st.versions.push({ label: verLabel, html: currentHtml });
      loadBuildIntoPreview(st.versions.length - 1);
      setDeskState(1, "done", `${verLabel} LIVE`);
      addLog("bot-1", `💻 PROGRAMMER — BUILT ${verLabel}`, `Loaded ${verLabel} into the live playable preview!`, currentHtml);

      // Give sandbox 950ms to boot and report any JS errors
      await new Promise((r) => setTimeout(r, 950));
      if (st.stopRequested) break;

      // 3. QA REVIEWER
      setDeskState(2, "working", `TESTING ${verLabel}...`);
      el.statusBadge.textContent = `QA REVIEW (${verLabel})...`;
      const errText = st.runtimeErrors.length
        ? `RUNTIME JS ERRORS CAPTURED:\n${st.runtimeErrors.join("\n")}`
        : "RUNTIME JS ERRORS CAPTURED: None (0 errors on boot).";

      let qaOut = "";
      if (api.isDemoMode()) {
        await new Promise((r) => setTimeout(r, 550));
        qaOut = iter === 1
          ? "VERDICT: NEEDS FIXES\n- Add a center court dashed line and ball motion trail.\n- Add vertical angle bounce off the player paddle."
          : "VERDICT: SHIP\n0 JS errors, smooth 60fps rally, neon trail & paddle physics look awesome!";
      } else {
        const res = await api.callChat({
          model: st.desks[2].modelSel.value,
          temperature: 0.35,
          maxTokens: 900,
          messages: [
            { role: "system", content: "You are a sharp QA Game Reviewer. Check the HTML5 game against the Spec and real Sandbox Runtime Errors. Line 1 MUST be 'VERDICT: SHIP' or 'VERDICT: NEEDS FIXES', followed by 2-4 crisp bullet points." },
            { role: "user", content: `SPEC:\n${spec}\n\n${errText}\n\nCODE (${verLabel}):\n${currentHtml.slice(0, 12000)}` }
          ]
        });
        qaOut = res.ok ? res.content : `VERDICT: NEEDS FIXES\n(QA Error: ${res.error})`;
      }

      st.lastQaFeedback = qaOut;
      const shipIt = /VERDICT:\s*SHIP/i.test(qaOut) && st.runtimeErrors.length === 0;
      setDeskState(2, shipIt ? "done" : "fix-needed", shipIt ? "SHIPPED ✅" : "FIXES NEEDED");
      addLog(shipIt ? "boss" : "chaos", `🔍 QA REVIEWER (${verLabel})`, qaOut);

      if (shipIt && iter < targetIters) {
        addLog("boss", "✨ QA PASSED EARLY!", `${verLabel} passed with 0 errors—skipping extra fix pass.`);
        break;
      }
    }

    // 4. RELEASE LEAD
    if (!st.stopRequested && st.versions.length > 0) {
      setDeskState(3, "working", "SHIPPING...");
      const latest = st.versions[st.versions.length - 1];
      let notes = `Shipped ${latest.label} (${st.runtimeErrors.length} JS errors). Play it right in the left window or click 📥 DOWNLOAD .HTML!`;
      if (!api.isDemoMode() && st.desks[3].modelSel.value) {
        const res = await api.callChat({
          model: st.desks[3].modelSel.value,
          temperature: 0.5,
          maxTokens: 350,
          messages: [
            { role: "system", content: "You are a snappy Release Manager. Write a 2-sentence launch announcement + exact controls reminder." },
            { role: "user", content: `Shipped ${latest.label} for: ${fullBrief}\nSpec:\n${spec}` }
          ]
        });
        if (res.ok && res.content) notes = res.content;
      }
      setDeskState(3, "done", "SHIPPED 🚀");
      addLog("qa-report", `🚀 RELEASE LEAD — ${latest.label} SHIPPED!`, notes);
    }

    el.statusBadge.textContent = "COMPLETE";
    setRunning(false);
  }

  async function runDirectorIteration(note) {
    if (st.running || !note.trim() || st.versions.length === 0) return;
    const api = window.ClankerAPI;
    const current = st.versions[st.activeVerIdx >= 0 ? st.activeVerIdx : st.versions.length - 1];
    const nextLabel = `v${st.versions.length + 1}`;

    setRunning(true);
    setDeskState(1, "working", `CODING ${nextLabel}...`);
    addLog("boss", `👑 DIRECTOR NOTE → ${nextLabel}`, note);

    let nextHtml = current.html;
    if (api.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      nextHtml = DEMO_PONG_V2;
    } else {
      const res = await api.callChat({
        model: st.desks[1].modelSel.value,
        temperature: 0.35,
        maxTokens: 3400,
        messages: [
          { role: "system", content: "You are an HTML5 Canvas Game Programmer. Apply the Director's requested change to the existing game and output ONLY the complete updated HTML (<!DOCTYPE html>...</html>)." },
          { role: "user", content: `DIRECTOR REQUEST:\n${note}\n\nCURRENT HTML:\n${current.html}` }
        ]
      });
      if (res.ok) {
        const extracted = extractHtmlCode(res.content);
        if (extracted && /<canvas/i.test(extracted)) nextHtml = extracted;
      }
    }

    st.versions.push({ label: nextLabel, html: nextHtml });
    loadBuildIntoPreview(st.versions.length - 1);
    setDeskState(1, "done", `${nextLabel} LIVE`);
    addLog("bot-1", `💻 PROGRAMMER — ${nextLabel} READY`, `Applied Director note and loaded ${nextLabel}!`, nextHtml);
    setRunning(false);
  }

  function downloadActiveBuild() {
    const ver = st.versions[st.activeVerIdx];
    if (!ver) return;
    const blob = new Blob([ver.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clanker_studio_${el.project.value}_${ver.label}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function resetStudio() {
    st.stopRequested = true;
    st.versions = [];
    st.activeVerIdx = -1;
    st.runtimeErrors = [];
    updateErrPill();
    renderVersionTabs();
    el.previewFrame.srcdoc = "";
    DESKS.forEach((_, i) => setDeskState(i, "", "IDLE"));
    el.statusBadge.textContent = "IDLE";
    el.log.innerHTML = `<div class="empty-feed"><p>🏗️ <strong>STUDIO RESET!</strong></p><p>Pick a project and press <strong>▶ BUILD GAME</strong>!</p></div>`;
  }

  function bindEvents() {
    el.btnRun.addEventListener("click", runStudioPipeline);
    el.btnStop.addEventListener("click", () => { st.stopRequested = true; });
    el.btnReset.addEventListener("click", resetStudio);
    el.btnReload.addEventListener("click", () => {
      if (st.activeVerIdx >= 0) loadBuildIntoPreview(st.activeVerIdx);
    });
    el.btnDownload.addEventListener("click", downloadActiveBuild);
    el.btnSync.addEventListener("click", () => {
      const m = st.desks[0]?.modelSel?.value;
      if (!m) return;
      st.desks.forEach((d) => { d.modelSel.value = m; });
    });
    el.iterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.iterInput.value.trim();
      if (val) {
        el.iterInput.value = "";
        runDirectorIteration(val);
      }
    });
    window.addEventListener("message", (e) => {
      if (e.data && e.data.type === "clanker-studio-err") {
        st.runtimeErrors.push(e.data.message);
        updateErrPill();
      }
    });
  }

  bindEvents();
  buildDesks();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.StudioApp = {
    onEnter: () => {
      st.active = true;
      populateModels(getModels());
    },
    onLeave: () => {
      st.active = false;
      st.stopRequested = true;
    }
  };
})();
