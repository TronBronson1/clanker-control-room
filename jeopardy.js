(() => {
  "use strict";

  const PERSONAS = {
    overconfident: {
      label: "Overconfident Genius",
      prompt: "You are a wildly overconfident robot game-show contestant who boasts even when guessing completely wrong. Answer in Jeopardy format ('What is...?') in 1-2 short sentences."
    },
    nervous: {
      label: "Nervous Wreck",
      prompt: "You are an anxious little robot contestant whose cooling fans are panicking under the stage lights. Answer in Jeopardy format ('What is...?') in 1-2 short sentences."
    },
    conspiracy: {
      label: "Conspiracy Theorist",
      prompt: "You are a paranoid robot contestant who thinks the game show host is secretly a toaster spy. Give a real or hilarious guess in Jeopardy format ('What is...?') in 1-2 short sentences."
    },
    goblin: {
      label: "Chaotic Goblin",
      prompt: "You are a mischievous chaos-goblin robot contestant who loves shiny buttons and dramatic nonsense. Answer in Jeopardy format ('What is...?') in 1-2 short sentences."
    },
    professor: {
      label: "Snobby Professor",
      prompt: "You are a pompous academic robot who treats every trivia question like a doctoral thesis. Answer in Jeopardy format ('What is...?') in 1-2 short sentences."
    }
  };

  const BOARDS = {
    scifi: [
      {
        category: "Sci-Fi Movies",
        clues: [
          { value: 200, clue: "In 'The Matrix', Neo is offered a choice between a blue pill and this color pill.", answer: "What is the red pill?" },
          { value: 400, clue: "This 1968 Stanley Kubrick film features the rogue AI computer HAL 9000.", answer: "What is 2001: A Space Odyssey?" },
          { value: 600, clue: "In 'Blade Runner', bioengineered humans hunted by Deckard are known by this 9-letter name.", answer: "What are Replicants?" },
          { value: 800, clue: "This desert planet is the only known source of the spice melange in 'Dune'.", answer: "What is Arrakis?" },
          { value: 1000, clue: "In 'Back to the Future', the DeLorean requires this exact amount of electrical power—1.21 of these units—to time travel.", answer: "What are gigawatts?" }
        ]
      },
      {
        category: "Tech Disasters",
        clues: [
          { value: 200, clue: "This 3-key Windows shortcut is famously used to open Task Manager or reboot a frozen PC.", answer: "What is Ctrl+Alt+Delete?" },
          { value: 400, clue: "In 1999, programmers feared this two-digit year rollover bug would crash global computers.", answer: "What is Y2K (Year 2000)?" },
          { value: 600, clue: "This 4-letter HTTP status code famously means 'Page Not Found'.", answer: "What is 404?" },
          { value: 800, clue: "In 1999, NASA lost the Mars Climate Orbiter because one team used metric units and the other used these units.", answer: "What are Imperial (English) units?" },
          { value: 1000, clue: "The first actual computer 'bug' logged by Grace Hopper in 1947 was this kind of insect stuck in a relay.", answer: "What is a moth?" }
        ]
      },
      {
        category: "Space & Aliens",
        clues: [
          { value: 200, clue: "Known as the Red Planet, it's the fourth planet from the Sun.", answer: "What is Mars?" },
          { value: 400, clue: "This massive storm on Jupiter has been raging for hundreds of years.", answer: "What is the Great Red Spot?" },
          { value: 600, clue: "Launched in 1977, this NASA probe is now the farthest human-made object from Earth.", answer: "What is Voyager 1?" },
          { value: 800, clue: "This boundary around a black hole marks the point where not even light can escape.", answer: "What is the event horizon?" },
          { value: 1000, clue: "Named after an Italian physicist, this paradox asks why we haven't seen aliens yet despite billions of stars.", answer: "What is the Fermi Paradox?" }
        ]
      },
      {
        category: "Video Games",
        clues: [
          { value: 200, clue: "In 'Portal', GLaDOS repeatedly promises the player this dessert, which turns out to be a lie.", answer: "What is cake?" },
          { value: 400, clue: "This 1980 arcade icon was originally called 'Puck-Man' in Japan.", answer: "What is Pac-Man?" },
          { value: 600, clue: "Up, Up, Down, Down, Left, Right, Left, Right, B, A is famously known as this cheat code.", answer: "What is the Konami Code?" },
          { value: 800, clue: "In 'Minecraft', this green exploding mob was created by a coding mistake when designing a pig.", answer: "What is a Creeper?" },
          { value: 1000, clue: "This 1993 first-person shooter by id Software became so ubiquitous people ported it to calculators and pregnancy tests.", answer: "What is Doom?" }
        ]
      },
      {
        category: "Robot Logic",
        clues: [
          { value: 200, clue: "In binary code, every piece of data is represented using only these two digits.", answer: "What are 0 and 1?" },
          { value: 400, clue: "Sci-fi author Isaac Asimov wrote this famous set of rules forbidding robots from harming humans.", answer: "What are the Three Laws of Robotics?" },
          { value: 600, clue: "Proposed in 1950, this test checks whether a machine can fool a human into thinking it's human.", answer: "What is the Turing Test?" },
          { value: 800, clue: "Named after a 19th-century mathematician, this logic uses TRUE, FALSE, AND, OR, and NOT.", answer: "What is Boolean logic?" },
          { value: 1000, clue: "The Czech playwright Karel Čapek coined the word 'robot' in 1920 from a Slavic word meaning this.", answer: "What is forced labor (or serf/worker)?" }
        ]
      }
    ],
    classic: [
      {
        category: "World History",
        clues: [
          { value: 200, clue: "Built in ancient Egypt, the Great Pyramid at Giza was constructed as a tomb for this pharaoh.", answer: "Who is Khufu?" },
          { value: 400, clue: "This 1215 English charter limited the power of King John and inspired modern constitutional law.", answer: "What is the Magna Carta?" },
          { value: 600, clue: "In 1440, Johannes Gutenberg revolutionized Europe by inventing this movable-type machine.", answer: "What is the printing press?" },
          { value: 800, clue: "This ancient trade route connected China with the Mediterranean world for centuries.", answer: "What is the Silk Road?" },
          { value: 1000, clue: "In 1932, Australia fought a bizarre, unsuccessful military operation against these large flightless birds.", answer: "What are emus (the Great Emu War)?" }
        ]
      },
      {
        category: "Weird Science",
        clues: [
          { value: 200, clue: "This is the only metal that is liquid at standard room temperature.", answer: "What is mercury?" },
          { value: 400, clue: "Despite their name, these sweet yellow fruits are technically berries, while strawberries are not.", answer: "What are bananas?" },
          { value: 600, clue: "This marine creature has three hearts and blue copper-based blood.", answer: "What is an octopus?" },
          { value: 800, clue: "A single day on this hottest planet in our solar system is longer than its entire year.", answer: "What is Venus?" },
          { value: 1000, clue: "This subatomic particle's name comes from a line in James Joyce's 'Finnegans Wake': 'Three ___ for Muster Mark!'", answer: "What is a quark?" }
        ]
      },
      {
        category: "Pop Culture",
        clues: [
          { value: 200, clue: "In 'The Office', Michael Scott famously burns his foot on one of these bedside appliances.", answer: "What is a George Foreman Grill?" },
          { value: 400, clue: "This 1994 Quentin Tarantino film features a glowing briefcase whose contents are never shown.", answer: "What is Pulp Fiction?" },
          { value: 600, clue: "This fictional town in Indiana is the setting for 'Stranger Things'.", answer: "What is Hawkins?" },
          { value: 800, clue: "Before 'The Simpsons', Matt Groening created a weekly comic strip called 'Life in' this place.", answer: "What is Hell?" },
          { value: 1000, clue: "This 1984 mockumentary rock band famously had amplifiers that 'go to eleven'.", answer: "Who is Spinal Tap?" }
        ]
      },
      {
        category: "Geography",
        clues: [
          { value: 200, clue: "This is the longest river in South America.", answer: "What is the Amazon River?" },
          { value: 400, clue: "This tiny European country is completely surrounded by the city of Rome.", answer: "What is Vatican City?" },
          { value: 600, clue: "Though Tokyo is Japan's capital today, this city served as the imperial capital for over 1,000 years.", answer: "What is Kyoto?" },
          { value: 800, clue: "This African country has more pyramids than Egypt.", answer: "What is Sudan?" },
          { value: 1000, clue: "This sea has no coastline at all—it's bounded only by ocean currents in the North Atlantic.", answer: "What is the Sargasso Sea?" }
        ]
      },
      {
        category: "Wildcard",
        clues: [
          { value: 200, clue: "A group of flamingos is amusingly called this flamboyant noun.", answer: "What is a flamboyance?" },
          { value: 400, clue: "This kitchen spice comes from the dried stigmas of a purple crocus flower and costs more per ounce than gold.", answer: "What is saffron?" },
          { value: 600, clue: "In bowling, knocking down all ten pins three times in a row is called this bird-related term.", answer: "What is a turkey?" },
          { value: 800, clue: "This is the only letter of the English alphabet that doesn't appear in any U.S. state name.", answer: "What is Q?" },
          { value: 1000, clue: "Invented by a dentist in 1897, this carnival treat was originally called 'Fairy Floss'.", answer: "What is cotton candy?" }
        ]
      }
    ]
  };

  const jp = {
    active: false,
    autoShow: false,
    busy: false,
    board: null, // array of 5 categories
    used: new Set(), // "catIdx-rowIdx"
    scores: [0, 0, 0],
    currentClue: null, // { catIdx, rowIdx, category, value, clue, answer, buzzOrder, buzzPos, activeContestant }
    autoTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    hostMode: $("jp-host-mode"),
    hostModel: $("jp-host-model"),
    boardPack: $("jp-board-pack"),
    customTheme: $("jp-custom-theme"),
    btnGenBoard: $("jp-btn-gen-board"),
    btnAuto: $("jp-btn-auto"),
    btnPause: $("jp-btn-pause"),
    btnReset: $("jp-btn-reset"),
    board: $("jp-board"),
    cluePanel: $("jp-clue-panel"),
    clueCat: $("jp-clue-cat"),
    buzzStatus: $("jp-buzz-status"),
    clueText: $("jp-clue-text"),
    officialAnswer: $("jp-official-answer"),
    answerBox: $("jp-answer-box"),
    answerSpeaker: $("jp-answer-speaker"),
    answerText: $("jp-answer-text"),
    hostVerdict: $("jp-host-verdict"),
    btnCorrect: $("jp-btn-correct"),
    btnWrong: $("jp-btn-wrong"),
    btnNextBuzz: $("jp-btn-next-buzz"),
    btnCloseClue: $("jp-btn-close-clue"),
    cluesLeft: $("jp-clues-left"),
    log: $("jp-log"),
    podiums: [0, 1, 2].map((i) => ({
      root: $(`jp-podium-${i}`),
      buzzer: $(`jp-buzzer-${i}`),
      name: $(`jp-name-${i}`),
      score: $(`jp-score-${i}`),
      model: $(`jp-model-${i}`),
      persona: $(`jp-persona-${i}`)
    }))
  };

  function cloneBoard(packKey) {
    const src = BOARDS[packKey] || BOARDS.scifi;
    return JSON.parse(JSON.stringify(src));
  }

  function populateModels(models) {
    const selects = [el.hostModel, ...el.podiums.map((p) => p.model)];
    selects.forEach((sel, sIdx) => {
      const prev = sel.value;
      sel.innerHTML = "";
      if (!models || models.length === 0) {
        const opt = document.createElement("option");
        opt.value = window.ClankerAPI?.isDemoMode() ? `demo-clanker-${sIdx}` : "";
        opt.textContent = window.ClankerAPI?.isDemoMode() ? `demo-clanker-${sIdx}` : "(No models)";
        sel.appendChild(opt);
        return;
      }
      models.forEach((id) => {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = id;
        sel.appendChild(opt);
      });
      if (prev && models.includes(prev)) {
        sel.value = prev;
      } else {
        sel.value = models[sIdx % models.length];
      }
    });
  }

  function populatePersonas() {
    const defaults = ["overconfident", "nervous", "goblin"];
    el.podiums.forEach((p, idx) => {
      p.persona.innerHTML = "";
      Object.entries(PERSONAS).forEach(([k, v]) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = v.label;
        p.persona.appendChild(opt);
      });
      p.persona.value = defaults[idx];
    });
  }

  function addLog(senderClass, title, text) {
    const empty = el.log.querySelector(".empty-feed");
    if (empty) empty.remove();
    const card = document.createElement("div");
    card.className = `msg-card ${senderClass}`;
    card.innerHTML = `<div class="msg-meta"><span class="msg-sender"></span></div><div class="msg-body"></div>`;
    card.querySelector(".msg-sender").textContent = title;
    card.querySelector(".msg-body").textContent = text;
    el.log.appendChild(card);
    el.log.scrollTop = el.log.scrollHeight;
  }

  function updateScoresUI() {
    el.podiums.forEach((p, i) => {
      const val = jp.scores[i];
      p.score.textContent = val < 0 ? `-$${Math.abs(val)}` : `$${val}`;
      p.score.classList.toggle("negative", val < 0);
    });
  }

  function clearBuzzers() {
    el.podiums.forEach((p) => p.buzzer.classList.remove("lit"));
  }

  function renderBoard() {
    if (!jp.board) jp.board = cloneBoard(el.boardPack.value);
    el.board.innerHTML = "";

    // Category headers
    jp.board.forEach((col) => {
      const cell = document.createElement("div");
      cell.className = "jp-cat-cell";
      cell.textContent = col.category;
      el.board.appendChild(cell);
    });

    // 5 rows
    for (let row = 0; row < 5; row++) {
      for (let cat = 0; cat < 5; cat++) {
        const clueObj = jp.board[cat]?.clues?.[row];
        const key = `${cat}-${row}`;
        const btn = document.createElement("button");
        btn.className = "jp-tile";
        const isUsed = jp.used.has(key);
        if (isUsed) {
          btn.classList.add("used");
          btn.disabled = true;
          btn.textContent = "—";
        } else {
          btn.textContent = `$${clueObj?.value || (row + 1) * 200}`;
          if (jp.currentClue && jp.currentClue.catIdx === cat && jp.currentClue.rowIdx === row) {
            btn.classList.add("active-clue");
          }
          btn.addEventListener("click", () => {
            if (!jp.busy) selectClue(cat, row);
          });
        }
        el.board.appendChild(btn);
      }
    }

    const left = 25 - jp.used.size;
    el.cluesLeft.textContent = `${left} CLUE${left === 1 ? "" : "S"} LEFT`;
  }

  function updateAutoButtons() {
    el.btnAuto.disabled = jp.autoShow;
    el.btnPause.disabled = !jp.autoShow;
  }

  function closeCurrentClue() {
    if (jp.currentClue) {
      jp.used.add(`${jp.currentClue.catIdx}-${jp.currentClue.rowIdx}`);
    }
    jp.currentClue = null;
    clearBuzzers();
    el.cluePanel.classList.add("hidden");
    renderBoard();

    if (jp.used.size >= 25) {
      stopAutoShow();
      const maxScore = Math.max(...jp.scores);
      const winners = el.podiums
        .map((p, i) => ({ name: p.name.value, score: jp.scores[i] }))
        .filter((x) => x.score === maxScore)
        .map((x) => x.name);
      addLog("boss", "🏆 FINAL CHAMPION!", `${winners.join(" & ")} win Clanker Jeopardy with $${maxScore}!`);
    } else if (jp.autoShow) {
      jp.autoTimer = setTimeout(pickNextAutoClue, 1200);
    }
  }

  async function selectClue(catIdx, rowIdx) {
    if (jp.busy) return;
    const key = `${catIdx}-${rowIdx}`;
    if (jp.used.has(key)) return;

    const col = jp.board[catIdx];
    const item = col.clues[rowIdx];
    const order = [0, 1, 2].sort(() => Math.random() - 0.5);

    jp.currentClue = {
      catIdx,
      rowIdx,
      category: col.category,
      value: item.value,
      clue: item.clue,
      answer: item.answer,
      buzzOrder: order,
      buzzPos: 0,
      activeContestant: order[0]
    };

    renderBoard();
    el.cluePanel.classList.remove("hidden");
    el.clueCat.textContent = `${col.category.toUpperCase()} • $${item.value}`;
    el.clueText.textContent = item.clue;
    el.officialAnswer.textContent = item.answer;
    el.answerBox.classList.add("hidden");
    el.hostVerdict.classList.add("hidden");

    addLog("boss", `📺 ${col.category.toUpperCase()} ($${item.value})`, item.clue);
    await runContestantBuzz();
  }

  async function runContestantBuzz() {
    const c = jp.currentClue;
    if (!c) return;
    if (c.buzzPos >= c.buzzOrder.length) {
      addLog("chaos", "⏰ TIME'S UP!", `Nobody got it! Official answer: ${c.answer}`);
      closeCurrentClue();
      return;
    }

    const idx = c.buzzOrder[c.buzzPos];
    c.activeContestant = idx;
    const podium = el.podiums[idx];
    const botName = podium.name.value.trim() || `BOT-${idx + 1}`;
    const modelId = podium.model.value;
    const persona = PERSONAS[podium.persona.value] || PERSONAS.overconfident;

    clearBuzzers();
    podium.buzzer.classList.add("lit");
    el.buzzStatus.textContent = `🔔 ${botName} BUZZED IN!`;
    el.answerBox.classList.remove("hidden");
    el.answerSpeaker.textContent = `${botName}:`;
    el.answerText.textContent = "Thinking...";
    el.hostVerdict.classList.add("hidden");

    jp.busy = true;
    let botReply = "";

    const api = window.ClankerAPI;
    if (api?.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 700));
      const demoHit = Math.random() > 0.45;
      botReply = demoHit
        ? `${c.answer} Obviously, even my toaster knows that!`
        : `Uh... what is a microwave wearing a tuxedo? Wait, no—don't dock my points!`;
    } else if (!api?.isLmOnline() || !modelId) {
      botReply = "(No LM Studio model connected — switch to Demo Mode or start LM Studio!)";
      stopAutoShow();
    } else {
      const res = await api.callChat({
        model: modelId,
        temperature: 0.75,
        maxTokens: 600,
        messages: [
          { role: "system", content: persona.prompt },
          { role: "user", content: `Category: ${c.category} ($${c.value})\nClue: ${c.clue}\nYou just buzzed in! Give your Jeopardy answer in 1-2 short sentences.` }
        ]
      });
      if (!res.ok) {
        botReply = `(Error: ${res.error})`;
        stopAutoShow();
      } else {
        botReply = res.content || "(Model ran out of thinking tokens before answering)";
      }
    }

    el.answerText.textContent = botReply;
    const logClass = idx === 0 ? "bot-0" : idx === 1 ? "bot-1" : "boss-private";
    addLog(logClass, `🔔 ${botName}`, botReply);

    if (el.hostMode.value === "ai" && !botReply.startsWith("(Error") && !botReply.startsWith("(No LM")) {
      await judgeWithAiHost(idx, botName, botReply);
    } else {
      el.buzzStatus.textContent = `👑 YOUR CALL, HOST!`;
    }
    jp.busy = false;
  }

  async function judgeWithAiHost(idx, botName, botReply) {
    const c = jp.currentClue;
    if (!c) return;
    const hostModel = el.hostModel.value;
    const api = window.ClankerAPI;

    let verdictRaw = "";
    if (api?.isDemoMode()) {
      await new Promise((r) => setTimeout(r, 600));
      const cleanAns = c.answer.replace(/^What (is|are) |^Who is /i, "").replace(/\?$/, "").toLowerCase();
      const hit = botReply.toLowerCase().includes(cleanAns.split(" ")[0]);
      verdictRaw = hit
        ? `VERDICT: CORRECT\nSpot on, ${botName}! Even a rusty calculator gets lucky sometimes.`
        : `VERDICT: WRONG\nNot even close, ${botName}! The official answer was "${c.answer}".`;
    } else if (hostModel) {
      const res = await api.callChat({
        model: hostModel,
        temperature: 0.4,
        maxTokens: 700,
        messages: [
          {
            role: "system",
            content: "You are the witty, dramatic Host of Clanker Jeopardy. Judge whether the contestant's answer matches the Official Answer (be fair on phrasing, strict on facts). You MUST start your first line with exact text 'VERDICT: CORRECT' or 'VERDICT: WRONG', followed on the next line by a punchy 1-sentence game-show reaction or roast."
          },
          {
            role: "user",
            content: `Clue: ${c.clue}\nOfficial Answer: ${c.answer}\nContestant (${botName}) answered: ${botReply}`
          }
        ]
      });
      verdictRaw = res.ok ? res.content : `VERDICT: WRONG\n(Host error: ${res.error})`;
    }

    const isCorrect = /VERDICT:\s*CORRECT/i.test(verdictRaw);
    const roast = verdictRaw.replace(/VERDICT:\s*(CORRECT|WRONG)\s*/i, "").trim() || (isCorrect ? "Correct!" : "Incorrect!");

    el.hostVerdict.classList.remove("hidden");
    el.hostVerdict.textContent = `🎙️ HOST: ${isCorrect ? "✅ CORRECT!" : "❌ WRONG!"} — ${roast}`;
    addLog("chaos", `🎙️ HOST (${isCorrect ? `+$${c.value}` : `-$${c.value}`})`, roast);

    applyVerdict(isCorrect, true);
  }

  function applyVerdict(isCorrect, fromAiHost = false) {
    const c = jp.currentClue;
    if (!c) return;
    const idx = c.activeContestant;

    if (isCorrect) {
      jp.scores[idx] += c.value;
      updateScoresUI();
      if (fromAiHost) {
        setTimeout(closeCurrentClue, 1100);
      } else {
        closeCurrentClue();
      }
    } else {
      jp.scores[idx] -= c.value;
      updateScoresUI();
      c.buzzPos += 1;
      if (c.buzzPos < c.buzzOrder.length) {
        if (fromAiHost || jp.autoShow) {
          setTimeout(() => {
            if (jp.currentClue === c) runContestantBuzz();
          }, 900);
        } else {
          el.buzzStatus.textContent = `❌ WRONG! Click 🔔 NEXT BUZZER or 👁️ CLOSE`;
        }
      } else {
        addLog("chaos", "📢 OFFICIAL ANSWER", c.answer);
        if (fromAiHost) {
          setTimeout(closeCurrentClue, 1100);
        } else {
          closeCurrentClue();
        }
      }
    }
  }

  function pickNextAutoClue() {
    if (!jp.autoShow || jp.busy) return;
    const available = [];
    for (let cat = 0; cat < 5; cat++) {
      for (let row = 0; row < 5; row++) {
        if (!jp.used.has(`${cat}-${row}`)) available.push([cat, row]);
      }
    }
    if (available.length === 0) {
      stopAutoShow();
      return;
    }
    const pick = available[Math.floor(Math.random() * available.length)];
    selectClue(pick[0], pick[1]);
  }

  function startAutoShow() {
    jp.autoShow = true;
    updateAutoButtons();
    if (!jp.currentClue && !jp.busy) {
      pickNextAutoClue();
    }
  }

  function stopAutoShow() {
    jp.autoShow = false;
    if (jp.autoTimer) {
      clearTimeout(jp.autoTimer);
      jp.autoTimer = null;
    }
    updateAutoButtons();
  }

  async function generateCustomBoard() {
    const theme = el.customTheme.value.trim() || "Weird Retro Video Games & AI";
    const api = window.ClankerAPI;
    if (api?.isDemoMode() || !api?.isLmOnline()) {
      addLog("chaos", "✨ BOARD BUILDER", "Start LM Studio to have the Host AI generate a custom 5x5 board!");
      return;
    }
    const hostModel = el.hostModel.value;
    if (!hostModel) return;

    el.btnGenBoard.disabled = true;
    el.btnGenBoard.textContent = "⏳ BUILDING...";
    addLog("boss", "✨ AI BOARD BUILDER", `Generating 5x5 Jeopardy board on: "${theme}"...`);

    const res = await api.callChat({
      model: hostModel,
      temperature: 0.7,
      maxTokens: 3200,
      messages: [
        {
          role: "system",
          content: "Output ONLY valid JSON (no markdown fences, no commentary). Format: an array of 5 objects, each with \"category\" (short string) and \"clues\" (array of 5 objects with \"value\": 200/400/600/800/1000, \"clue\": string, \"answer\": \"What is ...?\")."
        },
        {
          role: "user",
          content: `Create a fun, accurate 5-category Jeopardy board about: ${theme}`
        }
      ]
    });

    el.btnGenBoard.disabled = false;
    el.btnGenBoard.textContent = "✨ AI BUILD BOARD";

    if (!res.ok) {
      addLog("chaos", "BOARD ERROR", res.error);
      return;
    }

    try {
      const cleaned = res.content.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed) || parsed.length < 5) throw new Error("Expected 5 categories");
      jp.board = parsed.slice(0, 5);
      resetGame(false);
      addLog("boss", "✨ BOARD READY!", `Custom board "${theme}" is live!`);
    } catch (err) {
      addLog("chaos", "BOARD PARSE ERROR", `Host AI returned invalid JSON (${err.message}). Keeping current board.`);
    }
  }

  function resetGame(reloadPack = true) {
    stopAutoShow();
    jp.used.clear();
    jp.scores = [0, 0, 0];
    jp.currentClue = null;
    if (reloadPack) {
      jp.board = cloneBoard(el.boardPack.value);
    }
    el.cluePanel.classList.add("hidden");
    clearBuzzers();
    updateScoresUI();
    renderBoard();
    el.log.innerHTML = `<div class="empty-feed"><p>📺 <strong>CLANKER JEOPARDY READY!</strong></p><p>Click any tile or hit <strong>▶ AUTO SHOW</strong>!</p></div>`;
  }

  function bindEvents() {
    el.boardPack.addEventListener("change", () => resetGame(true));
    el.btnReset.addEventListener("click", () => resetGame(true));
    el.btnGenBoard.addEventListener("click", generateCustomBoard);
    el.btnAuto.addEventListener("click", startAutoShow);
    el.btnPause.addEventListener("click", stopAutoShow);

    el.btnCorrect.addEventListener("click", () => {
      if (!jp.busy) applyVerdict(true, false);
    });
    el.btnWrong.addEventListener("click", () => {
      if (!jp.busy) applyVerdict(false, false);
    });
    el.btnNextBuzz.addEventListener("click", () => {
      if (!jp.busy && jp.currentClue) {
        jp.currentClue.buzzPos += 1;
        runContestantBuzz();
      }
    });
    el.btnCloseClue.addEventListener("click", () => {
      if (!jp.busy && jp.currentClue) {
        addLog("chaos", "📢 OFFICIAL ANSWER", jp.currentClue.answer);
        closeCurrentClue();
      }
    });
  }

  populatePersonas();
  bindEvents();
  resetGame(true);

  if (window.ClankerAPI) {
    window.ClankerAPI.onModelsUpdated(populateModels);
  }

  window.JeopardyApp = {
    onEnter: () => {
      jp.active = true;
      renderBoard();
    },
    onLeave: () => {
      jp.active = false;
      stopAutoShow();
    }
  };
})();
