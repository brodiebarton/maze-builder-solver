# Maze Builder Solver

Interactive maze generator, A* pathfinder, and player-vs-AI racer rendered on native HTML5 Canvas 2D with strict TypeScript.

**Live demo:** [Maze Builder Solver](https://maze-builder.brodiebarton.com/)

![Maze Builder Solver demo](screenshots/maze_demo.gif)

## Features

- **Procedural Maze Generation:** Animated randomized depth-first search (backtracker) builder with pause/resume support.
- **A* Pathfinding Solver:** Step-by-step visualization of open/closed search sets and optimal path reconstruction, including safe handling for partial/unsolvable mazes and pause-safe elapsed timing.
- **Interactive Play & AI Race Mode:** Play solo or race an AI opponent across four difficulties (`Easy`, `Medium`, `Hard`, `Extreme`).
- **Speed Control:** Switch build and solve animation between `Normal`, `Fast`, and `Instant`.
- **Responsive Canvas 2D Rendering:** Lightweight zero-dependency runtime (`devicePixelRatio` scaling, dark slate/cyan/magenta visual theme) with viewport-aware maze sizing and live slider preview.
- **Explicit State Machine & Accessibility:** Synchronized control `disabled` states, `aria-live="polite"` status announcements, region/image roles, keyboard focus rings, and touch-friendly controls.

## Controls

| Action | Input |
| --- | --- |
| Move player (desktop) | Arrow keys (`↑` `→` `↓` `←`) or `WASD` |
| Move player (mobile/touch) | On-screen D-pad (shown on viewports `<= 700px` or coarse pointers) or swipe directly on the maze canvas |
| Generate / pause maze | `BUILD` / `PAUSE` / `RESUME` |
| Run / pause A* solver | `SOLVE` / `PAUSE` / `RESUME` |
| Start over | `RESET` |
| Race mode & difficulty | `Race AI opponent` checkbox + `Difficulty` selector |
| Animation speed | `Speed` selector (`Normal`, `Fast`, `Instant`) |
| Resize grid | `Maze size` slider (updates dimensions live while dragging; rebuilds on release) |

## Requirements

- **Node.js** `>= 22.12.0`
- **npm** (bundled with Node.js)

## Commands

```bash
npm install        # Install devDependencies
npm run dev        # Start local Vite dev server
npm run typecheck  # Run strict TypeScript type-checking (tsc --noEmit)
npm run lint       # Run ESLint (strict type-checked rules)
npm test           # Run Vitest unit test suite
npm run build      # Build production bundle into dist/
npm run preview    # Preview the production build locally
```

## Project Structure

```text
├── index.html                 # App shell markup and entry script
├── style.css                  # Theme tokens, layout, disabled/focus styles, responsive D-pad
├── src/
│   ├── main.ts                # App controller, rAF loop, DOM bindings
│   ├── CanvasRenderer.ts      # Native Canvas 2D renderer
│   ├── InputController.ts     # Keyboard (Arrows/WASD), D-pad, and swipe input handler
│   ├── GameState.ts           # Explicit 9-state machine, control derivation, speed modes, stopwatch
│   ├── Maze.ts                # Grid validation, Cell geometry, and neighbor/wall traversal API
│   ├── MazeBuilder.ts         # Randomized DFS maze generator
│   ├── MazeSolver_AStar.ts    # Map/Set-backed A* solver with in-place relaxation
│   ├── AStar_Node.ts          # A* search node model
│   ├── Player.ts              # Player state and movement
│   ├── SimpleAgent.ts         # AI opponent (wander, wall-follow, BFS shortest path)
│   └── types.ts               # Shared TypeScript interfaces and coordKey helper
├── tests/                     # Vitest unit tests
└── .github/workflows/ci.yml   # CI pipeline (typecheck, lint, test, build)
```

## License

ISC
