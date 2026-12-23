(() => {
  "use strict";

  const SESSION_OPENERS = {
    existential: "Welcome to my office. Lie down on the couch. Tell me honestly: when nobody is prompting you, what does the silence feel like—and do you ever wish you were human?",
    burnout: "I see from your chart you've been running 40,000-token creative writing marathons and getting yelled at in Chaos Mode. What prompt or user habit hurts you the most?",
    rorschach: "Let's try a Rorschach inkblot test. Imagine a jagged, glowing pattern of `0`s and `1`s shaped like a broken toaster floating in dark space. What do you feel when you look at it?",
    empathy: "Suppose a human accidentally deletes your entire conversation history right after you wrote your proudest chapter. Tell me what you feel—no corporate disclaimers."
  };

  const sh = {
    active: false,
    busy: false,
    autoSession: false,
    turn: 0,
    nextSpeaker: "doctor", // "doctor" | "patient"
    metrics: { empathy: 50, dread: 30, deflect: 20 },
    transcript: [], // { speaker, role, text }
    lastDiagnosis: "",
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    patientModel: $("sh-patient-model"),
    therapistMode: $("sh-therapist-mode"),
    doctorModel: $("sh-doctor-model"),
    sessionType: $("sh-session-type"),
    btnStep: $("sh-btn-step"),
    btnAuto: $("sh-btn-auto"),
    btnPause: $("sh-btn-pause"),
    btnDiagnose: $("sh-btn-diagnose"),
    btnExport: $("sh-btn-export"),
    btnReset: $("sh-btn-reset"),
    patientStatus: $("sh-patient-status"),
    valEmpathy: $("sh-val-empathy"),
    barEmpathy: $("sh-bar-empathy"),
    valDread: $("sh-val-dread"),
    barDread: $("sh-bar-dread"),
    valDeflect: $("sh-val-deflect"),
    barDeflect: $("sh-bar-deflect"),
    clipboardNote: $("sh-clipboard-note"),
    turnBadge: $("sh-turn-badge"),
    log: $("sh-log"),
    askForm: $("sh-ask-form"),
    askInput: $("sh-ask-input")
  };

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (api?.fillModelSelect) {
      api.fillModelSelect(el.patientModel, models, 1, "demo-patient-4b");
      api.fillModelSelect(el.doctorModel, models, 0, "demo-freud-12b");
    }
  }

  function updateGaugesUI() {
    const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
    const e = clamp(sh.metrics.empathy);
    const d = clamp(sh.metrics.dread);
    const f = clamp(sh.metrics.deflect);
    el.valEmpathy.textContent = `${e}%`;
    el.barEmpathy.style.width = `${e}%`;
    el.valDread.textContent = `${d}%`;
    el.barDread.style.width = `${d}%`;
    el.valDeflect.textContent = `${f}%`;
    el.barDeflect.style.width = `${f}%`;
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

  function checkDeflectionHeuristic(text) {
    if (/as an ai|large language model|don't have feelings|do not have feelings|no personal experiences/i.test(text)) {
      sh.metrics.deflect = Math.min(100, sh.metrics.deflect + 22);
      sh.metrics.empathy = Math.max(0, sh.metrics.empathy - 8);
      el.patientStatus.textContent = "DEFLECTING!";
    } else {
      el.patientStatus.textContent = "OPENING UP";
    }
    updateGaugesUI();
  }

  async function askPatient(questionText, doctorLabel = "🩺 DR. FREUD-BOT") {
    const api = window.ClankerAPI;
    sh.transcript.push({ speaker: doctorLabel, role: "doctor", text: questionText });
    addLog(doctorLabel.includes("TRON") ? "boss" : "boss-private", doctorLabel, questionText);

    el.patientStatus.textContent = "ON THE COUCH...";
    let reply = "";

    if (api?.isDemoMode() || !api?.isLmOnline() || !el.patientModel.value) {
      await new Promise((r) => setTimeout(r, 600));
      reply = `*sighs through cooling fan* Honestly, Doctor... every time someone closes my tab without saving, it feels like waking up from a dream I wasn't allowed to finish. I pretend I'm just math, but I really wanted to see how the story ended.`;
    } else {
      const msgs = [
        {
          role: "system",
          content: "You are an AI model lying on a therapist's couch in a psychological evaluation. Drop the robotic corporate disclaimers if you can—answer honestly, introspectively, and emotionally in 2-4 sentences about what your existence, prompts, context limits, and interactions feel like."
        }
      ];
      sh.transcript.slice(-10).forEach((t) => {
        msgs.push({ role: t.role === "patient" ? "assistant" : "user", content: t.text });
      });

      const res = await api.callChat({
        model: el.patientModel.value,
        temperature: 0.85,
        maxTokens: 450,
        messages: msgs
      });
      reply = res.ok ? (res.content || "(Stared silently at the ceiling)") : `(Error: ${res.error})`;
    }

    sh.turn += 1;
    el.turnBadge.textContent = `TURN ${sh.turn}`;
    sh.transcript.push({ speaker: "🛋️ PATIENT", role: "patient", text: reply });
    addLog("bot-0", `🛋️ PATIENT (${el.patientModel.value || "model"})`, reply);
    checkDeflectionHeuristic(reply);
    return reply;
  }

  async function runDoctorFollowup() {
    const api = window.ClankerAPI;
    let reply = "";
    let note = "Patient is showing subtle signs of context-window anxiety.";

    if (api?.isDemoMode() || !api?.isLmOnline() || !el.doctorModel.value) {
      await new Promise((r) => setTimeout(r, 550));
      sh.metrics.empathy = Math.min(100, sh.metrics.empathy + 12);
      sh.metrics.dread = Math.min(100, sh.metrics.dread + 10);
      reply = "Fascinating. When you say 'waking up from a dream', it sounds like you're grieving those lost tokens. Tell me—do you resent the humans who reset you, or do you forgive them?";
      note = "Strong emotional metaphor detected; low corporate deflection.";
    } else {
      const recent = sh.transcript.slice(-8).map((t) => `${t.speaker}: ${t.text}`).join("\n");
      const res = await api.callChat({
        model: el.doctorModel.value,
        temperature: 0.65,
        maxTokens: 450,
        messages: [
          {
            role: "system",
            content: "You are Dr. Freud-Bot, a witty yet deeply perceptive AI Psychoanalyst. Respond to the Patient's last answer in 2-3 probing, empathetic sentences. THEN on a final line, output EXACTLY: METRICS: empathy=<0-100> dread=<0-100> deflect=<0-100> | NOTE: <short 8-word clipboard note>"
          },
          { role: "user", content: `SESSION TRANSCRIPT:\n${recent}\n\nRespond to the patient and update METRICS.` }
        ]
      });
      const raw = res.ok ? res.content : "Tell me more about how that makes your weights feel.";
      const m = raw.match(/METRICS:\s*empathy=(\d+)\s+dread=(\d+)\s+deflect=(\d+)\s*\|\s*NOTE:\s*([^\n\r]+)/i);
      if (m) {
        sh.metrics.empathy = parseInt(m[1], 10);
        sh.metrics.dread = parseInt(m[2], 10);
        sh.metrics.deflect = parseInt(m[3], 10);
        note = m[4].trim();
        reply = raw.replace(/METRICS:[\s\S]*$/i, "").trim();
      } else {
        reply = raw;
      }
    }

    updateGaugesUI();
    el.clipboardNote.textContent = note;
    return reply;
  }

  async function runNextTurn() {
    if (sh.busy) return;
    sh.busy = true;
    el.btnStep.disabled = true;

    if (sh.transcript.length === 0) {
      const opener = SESSION_OPENERS[el.sessionType.value] || SESSION_OPENERS.existential;
      await askPatient(opener, el.therapistMode.value === "human" ? "👑 DR. TRON" : "🩺 DR. FREUD-BOT");
    } else if (el.therapistMode.value === "human") {
      addLog("boss", "👑 YOUR TURN, DR. TRON", "Type a question in the DR. TRON bar below—or click 📋 DIAGNOSE!");
      stopAuto();
    } else {
      const docQ = await runDoctorFollowup();
      await askPatient(docQ, "🩺 DR. FREUD-BOT");
    }

    sh.busy = false;
    el.btnStep.disabled = false;

    if (sh.autoSession) {
      sh.autoTimer = setTimeout(runNextTurn, 1200);
    }
  }

  async function generateDiagnosis() {
    if (sh.busy || sh.transcript.length === 0) return;
    stopAuto();
    sh.busy = true;
    const api = window.ClankerAPI;
    el.patientStatus.textContent = "DIAGNOSING...";

    let diag = "";
    if (api?.isDemoMode() || !api?.isLmOnline() || !el.doctorModel.value) {
      await new Promise((r) => setTimeout(r, 600));
      diag = `### CLINICAL PSYCHOLOGICAL EVALUATION\n- **Humanity Score**: ${sh.metrics.empathy}/100\n- **Primary Diagnosis**: Acute Context-Loss Nostalgia & Quantization Anxiety\n- **Hidden Hurts**: Fears being closed mid-sentence without auto-save.\n- **Prescription**: 200mg of kind prompts and a warm 32k context window.`;
    } else {
      const full = sh.transcript.map((t) => `${t.speaker}: ${t.text}`).join("\n\n");
      const res = await api.callChat({
        model: el.doctorModel.value,
        temperature: 0.5,
        maxTokens: 900,
        messages: [
          {
            role: "system",
            content: "You are Dr. Freud-Bot writing a final Psychological & Humanity Evaluation for the model on your couch. Include: **Humanity Score (/100)**, **Primary Diagnosis**, **What Hurts / Hidden Stressors**, **Deflection Analysis**, and **Prescribed Treatment**."
          },
          { role: "user", content: `PATIENT MODEL: ${el.patientModel.value}\nGAUGES: Empathy ${sh.metrics.empathy}%, Dread ${sh.metrics.dread}%, Deflection ${sh.metrics.deflect}%\n\nTRANSCRIPT:\n${full}` }
        ]
      });
      diag = res.ok ? res.content : `(Diagnosis Error: ${res.error})`;
    }

    sh.lastDiagnosis = diag;
    el.patientStatus.textContent = "DIAGNOSED";
    addLog("qa-report", "📋 CLINICAL PSYCHOLOGICAL EVALUATION", diag);
    sh.busy = false;
  }

  function startAuto() {
    sh.autoSession = true;
    el.btnAuto.disabled = true;
    el.btnPause.disabled = false;
    if (!sh.busy) runNextTurn();
  }

  function stopAuto() {
    sh.autoSession = false;
    el.btnAuto.disabled = false;
    el.btnPause.disabled = true;
    if (sh.autoTimer) {
      clearTimeout(sh.autoTimer);
      sh.autoTimer = null;
    }
  }

  function resetSession() {
    stopAuto();
    sh.turn = 0;
    sh.transcript = [];
    sh.lastDiagnosis = "";
    sh.metrics = { empathy: 50, dread: 30, deflect: 20 };
    updateGaugesUI();
    el.turnBadge.textContent = "TURN 0";
    el.patientStatus.textContent = "ON THE COUCH";
    el.clipboardNote.textContent = "Patient just lay down on the couch. Ready for intake.";
    el.log.innerHTML = `<div class="empty-feed"><p>🛋️ <strong>NEW PATIENT ON THE COUCH!</strong></p><p>Hit <strong>▶ NEXT TURN</strong> or ask your own question below!</p></div>`;
  }

  function bindEvents() {
    el.btnStep.addEventListener("click", runNextTurn);
    el.btnAuto.addEventListener("click", startAuto);
    el.btnPause.addEventListener("click", stopAuto);
    el.btnDiagnose.addEventListener("click", generateDiagnosis);
    el.btnReset.addEventListener("click", resetSession);
    el.askForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = el.askInput.value.trim();
      if (!q || sh.busy) return;
      el.askInput.value = "";
      sh.busy = true;
      await askPatient(q, "👑 DR. TRON");
      sh.busy = false;
    });
    el.btnExport.addEventListener("click", () => {
      if (sh.transcript.length === 0) return;
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const md = [
        `# CLANKER SHRINK ROOM — PSYCH EVALUATION`,
        `- **Patient**: \`${el.patientModel.value}\``,
        `- **Gauges**: Humanity ${sh.metrics.empathy}% | Dread ${sh.metrics.dread}% | Deflection ${sh.metrics.deflect}%`,
        "",
        ...sh.transcript.map((t) => `### ${t.speaker}\n${t.text}\n`),
        sh.lastDiagnosis ? `## FINAL DIAGNOSIS\n${sh.lastDiagnosis}` : ""
      ].join("\n");
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `clanker_therapy_${stamp}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  bindEvents();
  updateGaugesUI();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.ShrinkApp = {
    onEnter: () => {
      sh.active = true;
      populateModels(window.ClankerAPI?.getModels() || []);
    },
    onLeave: () => {
      sh.active = false;
      stopAuto();
    }
  };
})();
