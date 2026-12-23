(() => {
  "use strict";

  const HYPEMEN = [
    {
      name: "HypeBot_9000",
      avatar: "🔥",
      color: "#38f2ff",
      prompt: "You are HypeBot_9000 in a Discord chat. Cheer wildly in ALL CAPS energy for Tron! Max 14 words, 1 line."
    },
    {
      name: "BackseatGreg",
      avatar: "🎮",
      color: "#ffae38",
      prompt: "You are BackseatGreg in Discord. Give funny, slightly bossy unsolicited advice about what Tron just did. Max 15 words, 1 line."
    },
    {
      name: "StatNerd_404",
      avatar: "🤓",
      color: "#a78bfa",
      prompt: "You are StatNerd_404 in Discord. Make up a hilarious fake statistic or percentage praising Tron. Max 15 words, 1 line."
    },
    {
      name: "ChaosGremlin",
      avatar: "👹",
      color: "#fb7185",
      prompt: "You are ChaosGremlin in Discord. React with unhinged goblin hype and suggest doing something reckless next. Max 14 words, 1 line."
    },
    {
      name: "WholesomeMomBot",
      avatar: "💖",
      color: "#4ade80",
      prompt: "You are WholesomeMomBot in Discord. Be absurdly proud of Tron and remind them to hydrate. Max 15 words, 1 line."
    }
  ];

  const VIBES = {
    gaming: "Tron is playing a video game.",
    life: "Tron is doing normal everyday life stuff (hydrate, chores, chilling).",
    coding: "Tron is coding or building a local AI supercomputer."
  };

  const hy = {
    active: false,
    watching: false,
    busy: false,
    watchTimer: null,
    mediaStream: null,
    videoEl: null,
    canvasEl: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    visionModel: $("hy-vision-model"),
    chatModel: $("hy-chat-model"),
    interval: $("hy-interval"),
    vibe: $("hy-vibe"),
    btnWatch: $("hy-btn-watch"),
    btnPause: $("hy-btn-pause"),
    btnSnap: $("hy-btn-snap"),
    btnClear: $("hy-btn-clear"),
    previewImg: $("hy-preview-img"),
    captionBox: $("hy-caption-box"),
    members: $("hy-members"),
    feed: $("hy-feed"),
    typing: $("hy-typing"),
    manualForm: $("hy-manual-form"),
    manualInput: $("hy-manual-input")
  };

  function populateModels(models) {
    const api = window.ClankerAPI;
    if (!api?.fillModelSelect) return;

    api.fillModelSelect(el.visionModel, models, 0, "demo-vision-4b");
    api.fillModelSelect(el.chatModel, models, 1, "demo-hype-1b");

    if (models && models.length > 0) {
      const visionPick = models.find((m) => /vl|vision|gemma-4-e4b/i.test(m));
      if (visionPick) el.visionModel.value = visionPick;
      const smallPick = models.find((m) => /1b|1\.2b|1\.7b|e2b|3b/i.test(m));
      if (smallPick) el.chatModel.value = smallPick;
    }
  }

  function renderMembers() {
    el.members.innerHTML = "";
    HYPEMEN.forEach((m) => {
      const row = document.createElement("div");
      row.className = "hy-member-row";
      row.innerHTML = `<span class="hy-dot"></span><span>${m.avatar}</span><strong style="color:${m.color}">${m.name}</strong>`;
      el.members.appendChild(row);
    });
  }

  function addDiscordMessage(author, avatar, color, isBot, text) {
    const empty = el.feed.querySelector(".empty-feed");
    if (empty) empty.remove();

    const row = document.createElement("div");
    row.className = "hy-msg";

    const av = document.createElement("div");
    av.className = "hy-avatar";
    av.textContent = avatar;

    const content = document.createElement("div");
    content.className = "hy-msg-content";

    const head = document.createElement("div");
    head.className = "hy-msg-head";
    const nameEl = document.createElement("span");
    nameEl.className = "hy-username";
    nameEl.style.color = color;
    nameEl.textContent = author;
    head.appendChild(nameEl);

    if (isBot) {
      const tag = document.createElement("span");
      tag.className = "hy-bot-tag";
      tag.textContent = "BOT";
      head.appendChild(tag);
    }

    const timeEl = document.createElement("span");
    timeEl.className = "hy-time";
    timeEl.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    head.appendChild(timeEl);

    const body = document.createElement("div");
    body.className = "hy-msg-text";
    body.textContent = text;

    content.appendChild(head);
    content.appendChild(body);
    row.appendChild(av);
    row.appendChild(content);
    el.feed.appendChild(row);
    el.feed.scrollTop = el.feed.scrollHeight;
  }

  async function ensureScreenCapture() {
    if (hy.mediaStream && hy.mediaStream.active) return true;
    try {
      hy.mediaStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      hy.mediaStream.getVideoTracks()[0].addEventListener("ended", () => {
        stopWatching();
        hy.mediaStream = null;
        el.captionBox.textContent = "👁️ Screen share ended — click 📸 WATCH SCREEN or 📷 SNAP ONCE to reconnect.";
      });
      if (!hy.videoEl) {
        hy.videoEl = document.createElement("video");
        hy.videoEl.muted = true;
        hy.videoEl.playsInline = true;
      }
      hy.videoEl.srcObject = hy.mediaStream;
      await hy.videoEl.play();
      if (!hy.canvasEl) hy.canvasEl = document.createElement("canvas");
      return true;
    } catch (err) {
      el.captionBox.textContent = `👁️ Screen share cancelled (${err.message || err}). You can still use the Manual Hype Box below!`;
      return false;
    }
  }

  function grabFrameDataUrl() {
    const v = hy.videoEl;
    const c = hy.canvasEl;
    if (!v || !v.videoWidth) return null;
    const maxW = 768;
    const w = Math.min(maxW, v.videoWidth);
    const h = Math.max(1, Math.round(v.videoHeight * (w / v.videoWidth)));
    c.width = w;
    c.height = h;
    c.getContext("2d").drawImage(v, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.72);
  }

  async function triggerHypeBurst(eventText) {
    const api = window.ClankerAPI;
    const vibe = VIBES[el.vibe.value] || VIBES.gaming;
    el.typing.classList.remove("hidden");

    const responses = await Promise.all(HYPEMEN.map(async (bot) => {
      if (api?.isDemoMode() || !api?.isLmOnline() || !el.chatModel.value) {
        await new Promise((r) => setTimeout(r, 250 + Math.random() * 300));
        const demos = {
          HypeBot_9000: `LET'S GOOO TRON!! "${eventText.slice(0, 36)}" IS PURE LEGENDARY ENERGY!! 🔥`,
          BackseatGreg: `Nice move, now do it 10% faster with your eyes closed!`,
          StatNerd_404: `According to my calculations, that was a 99.7% top-tier gamer play!`,
          ChaosGremlin: `YESSS!! NOW PRESS EVERY BUTTON AT ONCE!! 👹⚡`,
          WholesomeMomBot: `I'm so proud of you sweetie! Don't forget to sip some water! 💖`
        };
        return { bot, text: demos[bot.name] };
      }

      const res = await api.callChat({
        model: el.chatModel.value,
        temperature: 0.95,
        maxTokens: 70,
        silent: true,
        messages: [
          { role: "system", content: `${bot.prompt} Context: ${vibe}` },
          { role: "user", content: `EVENT JUST HAPPENED: ${eventText}\nReact in Discord right now!` }
        ]
      });
      return {
        bot,
        text: res.ok ? (res.content || "POG!!") : `(Offline: ${res.error})`
      };
    }));

    el.typing.classList.add("hidden");
    for (const item of responses) {
      addDiscordMessage(item.bot.name, item.bot.avatar, item.bot.color, true, item.text);
      await new Promise((r) => setTimeout(r, 160));
    }
  }

  async function captureAndReact() {
    if (hy.busy) return;
    hy.busy = true;
    const api = window.ClankerAPI;

    try {
      const hasStream = await ensureScreenCapture();
      if (!hasStream) {
        stopWatching();
        return;
      }

      const dataUrl = grabFrameDataUrl();
      if (!dataUrl) {
        el.captionBox.textContent = "⏳ Waiting for video frame...";
        return;
      }

      el.previewImg.src = dataUrl;
      el.previewImg.classList.remove("hidden");

      let caption = "";
      if (api?.isDemoMode() || !api?.isLmOnline() || !el.visionModel.value) {
        caption = "Tron is locked in on screen with pure main-character energy.";
      } else {
        el.captionBox.textContent = "👁️ Vision 4B analyzing screen...";
        const vRes = await api.callChat({
          model: el.visionModel.value,
          temperature: 0.3,
          maxTokens: 120,
          silent: true,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: "Describe what is happening on Tron's screen in ONE short, punchy play-by-play sentence for a Discord hype chat." },
                { type: "image_url", image_url: { url: dataUrl } }
              ]
            }
          ]
        });
        caption = vRes.ok ? (vRes.content || "Something epic is happening on screen!") : `Vision error: ${vRes.error}`;
      }

      el.captionBox.textContent = `👁️ ${caption}`;
      await triggerHypeBurst(caption);
    } catch (err) {
      el.captionBox.textContent = `❌ ${String(err)}`;
    } finally {
      hy.busy = false;
      if (hy.watching && hy.active) {
        const delay = parseInt(el.interval.value, 10) || 8000;
        hy.watchTimer = setTimeout(captureAndReact, delay);
      }
    }
  }

  function startWatching() {
    if (hy.watching) return;
    hy.watching = true;
    el.btnWatch.disabled = true;
    el.btnPause.disabled = false;
    captureAndReact();
  }

  function stopWatching() {
    hy.watching = false;
    el.btnWatch.disabled = false;
    el.btnPause.disabled = true;
    if (hy.watchTimer) {
      clearTimeout(hy.watchTimer);
      hy.watchTimer = null;
    }
  }

  function bindEvents() {
    el.btnWatch.addEventListener("click", startWatching);
    el.btnPause.addEventListener("click", stopWatching);
    el.btnSnap.addEventListener("click", captureAndReact);
    el.btnClear.addEventListener("click", () => {
      el.feed.innerHTML = `<div class="empty-feed"><p>💬 <strong>#tron-hype-squad CLEARED!</strong></p></div>`;
    });
    el.manualForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = el.manualInput.value.trim();
      if (!val || hy.busy) return;
      el.manualInput.value = "";
      addDiscordMessage("Tron (You)", "👑", "#ffffff", false, val);
      hy.busy = true;
      await triggerHypeBurst(`Tron said: "${val}"`);
      hy.busy = false;
    });
  }

  renderMembers();
  bindEvents();

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.HypeApp = {
    onEnter: () => {
      hy.active = true;
      populateModels(window.ClankerAPI?.getModels() || []);
    },
    onLeave: () => {
      hy.active = false;
      stopWatching();
    }
  };
})();
