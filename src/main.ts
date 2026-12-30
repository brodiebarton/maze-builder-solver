import AStar_Node from './AStar_Node';
import CanvasRenderer from './CanvasRenderer';
import type { GameState, SpeedMode } from './GameState';
import {
	STATES,
	createStateMachine,
	createStopwatch,
	getControlStates,
	getStepsPerFrame,
	isSpeedMode,
	resolveResizeClamp,
} from './GameState';
import { attachInputController } from './InputController';
import Maze from './Maze';
import MazeBuilder from './MazeBuilder';
import MazeSolver_AStar from './MazeSolver_AStar';
import Player from './Player';
import SimpleAgent, { isDifficulty } from './SimpleAgent';
import type { Difficulty, RgbColor } from './types';

const CELL_WIDTH = 40;
const CELL_HEIGHT = 40;
const MIN_CELLS = 2;
const UI_RESERVE_PX = 360;
const VIEWPORT_PADDING_PX = 32;

const START_NODE_COLOR: RgbColor = [150, 150, 150];
const END_NODE_COLOR: RgbColor = [0, 200, 0];

interface DomRefs {
	readonly buildBtn: HTMLButtonElement | null;
	readonly solveBtn: HTMLButtonElement | null;
	readonly resetBtn: HTMLButtonElement | null;
	readonly raceToggle: HTMLInputElement | null;
	readonly difficultySelect: HTMLSelectElement | null;
	readonly speedSelect: HTMLSelectElement | null;
	readonly mazeSizeSlider: HTMLInputElement | null;
	readonly mazeSizeDisplay: HTMLElement | null;
	readonly playStatus: HTMLElement | null;
	readonly playerTimer: HTMLElement | null;
	readonly solverTimer: HTMLElement | null;
	readonly moveCount: HTMLElement | null;
	readonly dpadButtons: readonly HTMLButtonElement[];
}

interface GameSession {
	readonly maze: Maze;
	readonly builder: MazeBuilder;
	readonly startNode: AStar_Node;
	readonly endNode: AStar_Node;
	readonly solver: MazeSolver_AStar;
	readonly player: Player;
	readonly agent: SimpleAgent;
	runWasRace: boolean;
	preSolveState: GameState | null;
}

function queryElement<T extends Element>(id: string, ctor: abstract new () => T): T | null {
	const element = document.getElementById(id);
	return element instanceof ctor ? element : null;
}

function queryDpadButtons(): HTMLButtonElement[] {
	const container = queryElement('dpadControls', HTMLElement);
	if (container === null) return [];

	const buttons: HTMLButtonElement[] = [];
	for (const node of container.querySelectorAll('button[data-dir]')) {
		if (node instanceof HTMLButtonElement) {
			buttons.push(node);
		}
	}
	return buttons;
}

function formatSeconds(ms: number): string {
	return `${(ms / 1000).toFixed(2)}s`;
}

function getMaxCellsForScreen(): number {
	const maxCols = Math.floor((window.innerWidth - VIEWPORT_PADDING_PX) / CELL_WIDTH);
	const maxRows = Math.floor((window.innerHeight - UI_RESERVE_PX) / CELL_HEIGHT);
	return Math.max(MIN_CELLS, Math.min(maxCols, maxRows));
}

function setTextIfChanged(
	element: HTMLElement | null,
	nextText: string,
	previousText: string | null
): string | null {
	if (element === null || nextText === previousText) return previousText;
	element.textContent = nextText;
	return nextText;
}

function cacheDomRefs(): DomRefs {
	return {
		buildBtn: queryElement('buildButton', HTMLButtonElement),
		solveBtn: queryElement('solveButton', HTMLButtonElement),
		resetBtn: queryElement('resetButton', HTMLButtonElement),
		raceToggle: queryElement('raceToggle', HTMLInputElement),
		difficultySelect: queryElement('difficultySelect', HTMLSelectElement),
		speedSelect: queryElement('speedSelect', HTMLSelectElement),
		mazeSizeSlider: queryElement('mazeSize', HTMLInputElement),
		mazeSizeDisplay: queryElement('mazeSizeDisplay', HTMLElement),
		playStatus: queryElement('playStatus', HTMLElement),
		playerTimer: queryElement('playerTimer', HTMLElement),
		solverTimer: queryElement('solverTimer', HTMLElement),
		moveCount: queryElement('moveCount', HTMLElement),
		dpadButtons: queryDpadButtons(),
	};
}

function createSession(mazeWidth: number, mazeHeight: number, difficulty: Difficulty): GameSession {
	const maze = new Maze(mazeWidth, mazeHeight, CELL_WIDTH, CELL_HEIGHT);
	const builder = new MazeBuilder(maze);
	const startNode = new AStar_Node(0, 0);
	const endNode = new AStar_Node(maze.rows - 1, maze.cols - 1);
	startNode.color = START_NODE_COLOR;
	endNode.color = END_NODE_COLOR;

	const solver = new MazeSolver_AStar(startNode, endNode);
	const player = new Player(startNode.row, startNode.col);
	const agent = new SimpleAgent(startNode.row, startNode.col, difficulty);

	return {
		maze,
		builder,
		startNode,
		endNode,
		solver,
		player,
		agent,
		runWasRace: false,
		preSolveState: null,
	};
}

function initApp(): void {
	const container = queryElement('sketchContainer', HTMLElement);
	if (container === null) {
		throw new Error('Missing required #sketchContainer element in document.');
	}

	const dom = cacheDomRefs();
	let maxCells = getMaxCellsForScreen();
	let mazeCells = Math.max(MIN_CELLS, Math.floor(maxCells * 0.5));
	let mazeWidth = mazeCells * CELL_WIDTH;
	let mazeHeight = mazeCells * CELL_HEIGHT;

	const renderer = new CanvasRenderer(container, mazeWidth, mazeHeight);
	const machine = createStateMachine(STATES.IDLE);
	const playerTimer = createStopwatch();
	const solverTimer = createStopwatch();

	const getSelectedDifficulty = (): Difficulty => {
		const value = dom.difficultySelect?.value;
		return value !== undefined && isDifficulty(value) ? value : 'medium';
	};

	const getSelectedSpeed = (): SpeedMode => {
		const value = dom.speedSelect?.value;
		return value !== undefined && isSpeedMode(value) ? value : 'normal';
	};

	let raceEnabled = dom.raceToggle?.checked ?? false;
	let speedMode = getSelectedSpeed();
	let lastPlayerTimerText: string | null = null;
	let lastSolverTimerText: string | null = null;
	let lastMoveCountText: string | null = null;
	let lastPlayStatusText: string | null = null;
	let lastFrameTime: number | null = null;

	let session = createSession(mazeWidth, mazeHeight, getSelectedDifficulty());

	const isSolvePaused = (): boolean =>
		session.solver.closedCount > 0 && !session.solver.isSolved && !session.solver.hasNoPath;

	const updateTimerDisplays = (): void => {
		const playerText = `Player: ${formatSeconds(playerTimer.getElapsedMs())}`;
		const solverText = `Solver: ${formatSeconds(solverTimer.getElapsedMs())}`;
		const moveText = `Moves: ${String(session.player.moveCount)}`;

		lastPlayerTimerText = setTextIfChanged(dom.playerTimer, playerText, lastPlayerTimerText);
		lastSolverTimerText = setTextIfChanged(dom.solverTimer, solverText, lastSolverTimerText);
		lastMoveCountText = setTextIfChanged(dom.moveCount, moveText, lastMoveCountText);
	};

	const getPlayStatusMessage = (): string => {
		switch (machine.state) {
			case STATES.IDLE:
				return '';
			case STATES.BUILDING:
				return 'Building maze...';
			case STATES.BUILD_PAUSED:
				if (session.solver.hasNoPath) {
					return 'No path found yet — resume BUILD to continue';
				}
				return isSolvePaused() ? 'Solver paused' : 'Build paused';
			case STATES.READY:
				if (isSolvePaused()) {
					return 'Solver paused';
				}
				return raceEnabled
					? 'Move with arrows, WASD, or touch to race the AI'
					: 'Move with arrows, WASD, or touch to play';
			case STATES.PLAYING:
				return session.runWasRace
					? 'Racing the AI...'
					: 'Move with arrows, WASD, or touch to play';
			case STATES.WON:
				return session.runWasRace ? 'You win the race!' : 'You win!';
			case STATES.LOST:
				return 'AI wins!';
			case STATES.SOLVING:
				return 'Solving maze...';
			case STATES.SOLVED:
				return 'Maze solved!';
		}
	};

	const updatePlayStatus = (): void => {
		lastPlayStatusText = setTextIfChanged(
			dom.playStatus,
			getPlayStatusMessage(),
			lastPlayStatusText
		);
	};

	const syncControls = (): void => {
		const controls = getControlStates(machine.state, {
			raceEnabled,
			isSolvePaused: isSolvePaused(),
		});

		if (dom.buildBtn !== null) {
			dom.buildBtn.disabled = controls.buildDisabled;
			if (dom.buildBtn.textContent !== controls.buildLabel) {
				dom.buildBtn.textContent = controls.buildLabel;
			}
		}
		if (dom.solveBtn !== null) {
			dom.solveBtn.disabled = controls.solveDisabled;
			if (dom.solveBtn.textContent !== controls.solveLabel) {
				dom.solveBtn.textContent = controls.solveLabel;
			}
		}
		if (dom.resetBtn !== null) {
			dom.resetBtn.disabled = controls.resetDisabled;
		}
		if (dom.raceToggle !== null) {
			dom.raceToggle.disabled = controls.raceToggleDisabled;
		}
		if (dom.difficultySelect !== null) {
			dom.difficultySelect.disabled = controls.difficultyDisabled;
		}
		for (const button of dom.dpadButtons) {
			button.disabled = controls.dpadDisabled;
		}
	};

	const syncUi = (): void => {
		syncControls();
		updatePlayStatus();
		updateTimerDisplays();
	};

	const transitionTo = (nextState: GameState): void => {
		machine.transition(nextState);
		syncUi();
	};

	const syncSizeSlider = (): void => {
		const clamp = resolveResizeClamp(mazeCells, getMaxCellsForScreen(), MIN_CELLS);
		maxCells = clamp.maxCells;
		mazeCells = clamp.nextCells;

		if (dom.mazeSizeSlider !== null) {
			dom.mazeSizeSlider.min = String(MIN_CELLS);
			dom.mazeSizeSlider.max = String(maxCells);
			dom.mazeSizeSlider.value = String(mazeCells);
		}
		if (dom.mazeSizeDisplay !== null) {
			dom.mazeSizeDisplay.textContent = `${String(mazeCells)} x ${String(mazeCells)}`;
		}
	};

	const resetMaze = (clearCanvas = true): void => {
		if (clearCanvas) {
			renderer.clear();
		}

		session = createSession(mazeWidth, mazeHeight, getSelectedDifficulty());
		playerTimer.reset();
		solverTimer.reset();
		transitionTo(STATES.IDLE);
	};

	const applyMazeSize = (cells: number): void => {
		const clamp = resolveResizeClamp(cells, getMaxCellsForScreen(), MIN_CELLS);
		mazeCells = clamp.nextCells;
		mazeWidth = mazeCells * CELL_WIDTH;
		mazeHeight = mazeCells * CELL_HEIGHT;
		renderer.resize(mazeWidth, mazeHeight);
		resetMaze();
		syncSizeSlider();
	};

	const renderFrame = (): void => {
		const complete = session.builder.isComplete();
		const showAgent = complete && (machine.state === STATES.READY ? raceEnabled : session.runWasRace);
		const showPlayerPath = session.player.hasReachedGoal(session.endNode);

		renderer.render({
			maze: session.maze,
			state: machine.state,
			startNode: session.startNode,
			endNode: session.endNode,
			solver: session.solver,
			player: session.player,
			agent: session.agent,
			showPlayer: complete,
			showAgent,
			showPlayerPath,
		});
	};

	const stepBuilding = (): void => {
		const maxSafeSteps = session.maze.totalCells * 4 + 16;
		const limit = Math.min(getStepsPerFrame(speedMode), maxSafeSteps);

		for (let step = 0; step < limit; step += 1) {
			if (!session.builder.isBuilding || session.builder.isComplete()) {
				break;
			}
			session.builder.build();
		}

		if (session.builder.isComplete()) {
			transitionTo(STATES.READY);
		}
	};

	const stepSolving = (): void => {
		const maxSafeSteps = session.maze.totalCells * 4 + 16;
		const limit = Math.min(getStepsPerFrame(speedMode), maxSafeSteps);

		for (let step = 0; step < limit; step += 1) {
			if (!session.solver.isSolving) {
				break;
			}
			session.solver.solve(session.maze);
		}

		if (!session.solver.isSolving) {
			solverTimer.pause();
			if (session.solver.isSolved) {
				transitionTo(STATES.SOLVED);
			} else {
				transitionTo(session.preSolveState ?? STATES.BUILD_PAUSED);
			}
		}
	};

	const handlePlayerMove = (dRow: number, dCol: number): void => {
		if (machine.state !== STATES.READY && machine.state !== STATES.PLAYING) {
			return;
		}

		if (machine.state === STATES.READY) {
			if (session.solver.closedCount > 0 || solverTimer.getElapsedMs() > 0) {
				session.solver.reset();
				solverTimer.reset();
			}
			session.runWasRace = raceEnabled;
			playerTimer.start();
			if (session.runWasRace) {
				session.agent.setDifficulty(getSelectedDifficulty());
				session.agent.reset(session.startNode);
				session.agent.startRace(session.maze, session.endNode);
			}
			transitionTo(STATES.PLAYING);
		}

		const moved = session.player.move(session.maze, dRow, dCol);
		if (moved && session.player.hasReachedGoal(session.endNode)) {
			playerTimer.pause();
			session.agent.isRacing = false;
			transitionTo(STATES.WON);
		} else if (moved) {
			updateTimerDisplays();
		}
	};

	resetMaze(false);
	syncSizeSlider();
	renderFrame();

	dom.buildBtn?.addEventListener('click', () => {
		if (machine.state === STATES.IDLE) {
			session.builder.isBuilding = true;
			transitionTo(STATES.BUILDING);
		} else if (machine.state === STATES.BUILDING) {
			session.builder.isBuilding = false;
			transitionTo(STATES.BUILD_PAUSED);
		} else if (machine.state === STATES.BUILD_PAUSED) {
			if (
				session.solver.closedCount > 0 ||
				session.solver.hasNoPath ||
				solverTimer.getElapsedMs() > 0
			) {
				session.solver.reset();
				solverTimer.reset();
			}
			session.builder.isBuilding = true;
			transitionTo(STATES.BUILDING);
		}
	});

	dom.solveBtn?.addEventListener('click', () => {
		if (machine.state === STATES.SOLVING) {
			session.solver.isSolving = false;
			solverTimer.pause();
			transitionTo(session.preSolveState ?? STATES.READY);
		} else if (
			machine.state === STATES.BUILD_PAUSED ||
			machine.state === STATES.READY ||
			machine.state === STATES.WON ||
			machine.state === STATES.LOST
		) {
			if (session.solver.hasNoPath) {
				session.solver.reset();
				solverTimer.reset();
			}
			session.preSolveState = machine.state;
			session.solver.isSolving = true;
			solverTimer.start();
			transitionTo(STATES.SOLVING);
		}
	});

	dom.resetBtn?.addEventListener('click', () => {
		resetMaze();
	});

	dom.raceToggle?.addEventListener('change', () => {
		if (dom.raceToggle === null) return;
		if (machine.state === STATES.PLAYING || machine.state === STATES.SOLVING) {
			dom.raceToggle.checked = raceEnabled;
			return;
		}
		raceEnabled = dom.raceToggle.checked;
		if (
			machine.state === STATES.IDLE ||
			machine.state === STATES.BUILDING ||
			machine.state === STATES.BUILD_PAUSED ||
			machine.state === STATES.READY
		) {
			session.agent.setDifficulty(getSelectedDifficulty());
			session.agent.reset(session.startNode);
		}
		syncUi();
	});

	dom.difficultySelect?.addEventListener('change', () => {
		if (dom.difficultySelect === null) return;
		if (machine.state === STATES.PLAYING || machine.state === STATES.SOLVING) {
			dom.difficultySelect.value = session.agent.difficulty;
			return;
		}
		session.agent.setDifficulty(getSelectedDifficulty());
		if (
			machine.state !== STATES.WON &&
			machine.state !== STATES.LOST &&
			machine.state !== STATES.SOLVED
		) {
			session.agent.reset(session.startNode);
		}
	});

	dom.speedSelect?.addEventListener('change', () => {
		speedMode = getSelectedSpeed();
	});

	dom.mazeSizeSlider?.addEventListener('input', () => {
		if (dom.mazeSizeSlider === null || dom.mazeSizeDisplay === null) return;
		const preview = resolveResizeClamp(
			Number(dom.mazeSizeSlider.value),
			getMaxCellsForScreen(),
			MIN_CELLS
		);
		dom.mazeSizeDisplay.textContent = `${String(preview.nextCells)} x ${String(preview.nextCells)}`;
	});

	dom.mazeSizeSlider?.addEventListener('change', () => {
		if (dom.mazeSizeSlider === null) return;
		applyMazeSize(Number(dom.mazeSizeSlider.value));
	});

	window.addEventListener('resize', () => {
		const clamp = resolveResizeClamp(mazeCells, getMaxCellsForScreen(), MIN_CELLS);
		if (clamp.needsResize) {
			applyMazeSize(clamp.nextCells);
		} else {
			syncSizeSlider();
		}
	});

	attachInputController({
		swipeSurface: container,
		dpadButtons: dom.dpadButtons,
		canAcceptMove: () => machine.state === STATES.READY || machine.state === STATES.PLAYING,
		onMove: handlePlayerMove,
	});

	const tick = (timestamp: number): void => {
		const deltaMs = lastFrameTime === null ? 0 : timestamp - lastFrameTime;
		lastFrameTime = timestamp;

		if (machine.state === STATES.BUILDING) {
			stepBuilding();
		}

		if (machine.state === STATES.SOLVING) {
			stepSolving();
		}

		if (machine.state === STATES.PLAYING && session.runWasRace) {
			session.agent.update(deltaMs);
			if (session.agent.hasReachedGoal(session.endNode)) {
				playerTimer.pause();
				session.agent.isRacing = false;
				transitionTo(STATES.LOST);
			}
		}

		if (playerTimer.isRunning() || solverTimer.isRunning()) {
			updateTimerDisplays();
		}

		renderFrame();
		window.requestAnimationFrame(tick);
	};

	window.requestAnimationFrame(tick);
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
	initApp();
}
