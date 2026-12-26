# Clanker Control Room

A fun playground for testing small local models on your PC.

A zero-dependency local AI Arcade & Game Dev Lab for **LM Studio** (`http://localhost:8765` -> `http://localhost:1234`), powered by a built-in Windows PowerShell HTTP server + pure HTML/CSS/JS.

## Quick Start
1. Open **LM Studio**, load your model(s), and start the **Local Server** on port `1234`.
2. Double-click `Launch_Clanker_Control_Room.bat` (or run `server.ps1 -OpenBrowser`).

## Modes (Main Hub)
- **Funny / Chaos Shows**
  - **Clanker Lounge**: Two animated SVG bots debate topics with Supervisor interrupts & Chaos Twists.
  - **1B Swarm Battle Royale**: 4–6 mini-bots fight for survival while an AI Emperor (or you) zaps one each round.
  - **Clanker Courtroom**: Prosecutor, Defense, Witness, Defendant & 12B Judge over absurd crimes.
- **Fun Games**
  - **Clanker Jeopardy!**: 5x5 board, 3 buzzing podiums, AI Host roasts, and AI board generation.
  - **Clanker Mafia**: 5 crewmates, 1 secret Rogue Toaster, night sabotage, parallel day debate & airlock votes.
  - **Super-Speed AI Pong**: 60 FPS neon Pong driven by async 1-token LLM reflexes (or `W/S` & `↑/↓`).
- **Work & Game Lab**
  - **AI Game Dev Studio**: 4-role dev team (Designer -> Programmer -> Live Sandbox QA -> Iterator) building playable HTML5 games.
  - **Novelty Lab**: Evolutionary creativity team (Diverge -> Cliché Killer Critic -> Mutate Gen 1..N).
  - **Long-Context Benchmark**: Large Instructor vs Small Writer up to 40k+ tokens with auto-pauses, hidden whispers, and Judge export.
  - **QA Lab Playtester**: Tool-using Clanker running Godot headless tests, smoke runs, and reading `data/*.json`.
  - **Balance & Synergy Auditor**: Exact JS DPS math pre-pass + 4x 4B auditors + 12B Lead Balance Designer.
  - **Parallel Writers' Room**: 4x 4B specialists pitching in parallel + 12B Director synthesis.

## Game tools (optional)
The QA Lab and Balance Auditor use a separate Godot game, Citizens Arena 2.5D, which is not included here. Everything else works without it. By default the server looks for the game and Godot in folders next to this one. To use other locations, set these environment variables before launching:

- `CLANKER_GAME_DIR`: the folder that contains the game's `project.godot`
- `CLANKER_GODOT_EXE`: the full path to the Godot console `.exe`

## License
[MIT](LICENSE)
