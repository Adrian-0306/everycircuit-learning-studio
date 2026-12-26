# EveryCircuit Learning Studio (John Bird 6th Ed.)

An interactive electrical and electronic principles learning studio pairing a real-time Modified Nodal Analysis (MNA) circuit simulator with curriculum content aligned to *Electrical and Electronic Principles and Technology* (John Bird, 6th Edition).

## Features

- **Real-Time MNA Circuit Simulator** — 36-component component library solved in real time using Modified Nodal Analysis on an HTML5 Canvas 2D workspace.
- **Animated Current Visualization** — Live animated charge dots with a toggle between **Conventional** and **Electron** flow.
- **Interactive Controls & Instruments** — Tactile **Rotary Knob** parameter tuner and a multi-channel **Oscilloscope**.
- **Structured Curriculum** — 5 Parts, 27 Chapters, 4 Formulae Sheets, 8 Revision Tests, 137 SM-2 spaced-repetition Flashcards, and 27 3-mode interactive labs (including Chapter 27 practicals 27.1–27.10).
- **Interactive Physics Visualizers** — 5 dedicated physics visualizers embedded alongside chapter content.
- **Themes** — Switchable **Dark Studio** and **Light Reading** themes.
- **Local-First Persistence** — All progress and saved circuits are stored locally in the browser with JSON export and import.

## Tech Stack

- **Build & Runtime:** Vite, React 18, TypeScript
- **Styling & Math:** Tailwind CSS, KaTeX, Lucide Icons
- **Simulation & Graphics:** HTML5 Canvas 2D
- **Testing:** Vitest (with jsdom)

## Getting Started

```bash
npm install
npm run dev      # Start local development server
npm test         # Run the Vitest test suite
npm run build    # Type-check and build for production
```

## Screenshots

- `screenshots/dashboard.png`
- `screenshots/free_sandbox.png`
- `screenshots/split_screen_lab.png`
- `screenshots/chapter_visualizer.png`
