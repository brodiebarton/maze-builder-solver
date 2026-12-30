export const STATES = {
	IDLE: 'idle',
	BUILDING: 'building',
	BUILD_PAUSED: 'build_paused',
	READY: 'ready',
	PLAYING: 'playing',
	WON: 'won',
	LOST: 'lost',
	SOLVING: 'solving',
	SOLVED: 'solved',
} as const;

export type GameState = (typeof STATES)[keyof typeof STATES];

export const VALID_TRANSITIONS: Readonly<Record<GameState, readonly GameState[]>> = {
	[STATES.IDLE]: [STATES.BUILDING, STATES.IDLE],
	[STATES.BUILDING]: [STATES.BUILD_PAUSED, STATES.READY, STATES.IDLE],
	[STATES.BUILD_PAUSED]: [STATES.BUILDING, STATES.SOLVING, STATES.IDLE],
	[STATES.READY]: [STATES.PLAYING, STATES.SOLVING, STATES.IDLE],
	[STATES.PLAYING]: [STATES.WON, STATES.LOST, STATES.IDLE],
	[STATES.WON]: [STATES.SOLVING, STATES.IDLE],
	[STATES.LOST]: [STATES.SOLVING, STATES.IDLE],
	[STATES.SOLVING]: [
		STATES.SOLVED,
		STATES.BUILD_PAUSED,
		STATES.READY,
		STATES.WON,
		STATES.LOST,
		STATES.IDLE,
	],
	[STATES.SOLVED]: [STATES.IDLE],
};

export interface StateMachine {
	readonly state: GameState;
	canTransition(nextState: GameState): boolean;
	transition(nextState: GameState): GameState;
}

export function createStateMachine(initialState: GameState = STATES.IDLE): StateMachine {
	let currentState = initialState;

	return {
		get state(): GameState {
			return currentState;
		},
		canTransition(nextState: GameState): boolean {
			return VALID_TRANSITIONS[currentState].includes(nextState);
		},
		transition(nextState: GameState): GameState {
			if (!VALID_TRANSITIONS[currentState].includes(nextState)) {
				throw new Error(`Invalid maze state transition: ${currentState} -> ${nextState}`);
			}
			currentState = nextState;
			return currentState;
		},
	};
}

export type SpeedMode = 'normal' | 'fast' | 'instant';

export const SPEED_STEPS_PER_FRAME: Readonly<Record<SpeedMode, number>> = {
	normal: 1,
	fast: 8,
	instant: Number.POSITIVE_INFINITY,
};

export function isSpeedMode(value: string): value is SpeedMode {
	return Object.hasOwn(SPEED_STEPS_PER_FRAME, value);
}

export function getStepsPerFrame(mode: SpeedMode): number {
	return SPEED_STEPS_PER_FRAME[mode];
}

export interface ControlStateOptions {
	readonly raceEnabled?: boolean;
	readonly isSolvePaused?: boolean;
}

export interface ControlStates {
	readonly buildDisabled: boolean;
	readonly buildLabel: 'BUILD' | 'PAUSE' | 'RESUME';
	readonly solveDisabled: boolean;
	readonly solveLabel: 'SOLVE' | 'PAUSE' | 'RESUME';
	readonly resetDisabled: boolean;
	readonly raceToggleDisabled: boolean;
	readonly difficultyDisabled: boolean;
	readonly dpadDisabled: boolean;
}

export function getControlStates(
	state: GameState,
	options: ControlStateOptions = {}
): ControlStates {
	const raceEnabled = options.raceEnabled ?? false;
	const isSolvePaused = options.isSolvePaused ?? false;

	const buildDisabled = !(
		state === STATES.IDLE ||
		state === STATES.BUILDING ||
		state === STATES.BUILD_PAUSED
	);
	const buildLabel =
		state === STATES.BUILDING
			? 'PAUSE'
			: state === STATES.BUILD_PAUSED
				? 'RESUME'
				: 'BUILD';

	const solveDisabled = !(
		state === STATES.BUILD_PAUSED ||
		state === STATES.READY ||
		state === STATES.WON ||
		state === STATES.LOST ||
		state === STATES.SOLVING
	);
	const solveLabel =
		state === STATES.SOLVING
			? 'PAUSE'
			: isSolvePaused && !solveDisabled
				? 'RESUME'
				: 'SOLVE';

	const resetDisabled = state === STATES.IDLE;
	const raceToggleDisabled = state === STATES.PLAYING || state === STATES.SOLVING;
	const difficultyDisabled = raceToggleDisabled || !raceEnabled;
	const dpadDisabled = !(state === STATES.READY || state === STATES.PLAYING);

	return {
		buildDisabled,
		buildLabel,
		solveDisabled,
		solveLabel,
		resetDisabled,
		raceToggleDisabled,
		difficultyDisabled,
		dpadDisabled,
	};
}

export interface ResizeClampResult {
	readonly maxCells: number;
	readonly nextCells: number;
	readonly needsResize: boolean;
}

export function resolveResizeClamp(
	currentCells: number,
	maxCellsForScreen: number,
	minCells = 2
): ResizeClampResult {
	const clampedMax = Math.max(minCells, maxCellsForScreen);
	const needsResize = currentCells > clampedMax;
	const nextCells = Math.max(minCells, Math.min(currentCells, clampedMax));

	return {
		maxCells: clampedMax,
		nextCells,
		needsResize,
	};
}

export interface Stopwatch {
	start(): void;
	pause(): void;
	reset(): void;
	getElapsedMs(): number;
	isRunning(): boolean;
}

export function createStopwatch(nowFn: () => number = () => performance.now()): Stopwatch {
	let startTime: number | null = null;
	let elapsedMs = 0;
	let running = false;

	return {
		start(): void {
			if (running) return;
			startTime = nowFn();
			running = true;
		},
		pause(): void {
			if (!running || startTime === null) return;
			elapsedMs += Math.max(0, nowFn() - startTime);
			startTime = null;
			running = false;
		},
		reset(): void {
			startTime = null;
			elapsedMs = 0;
			running = false;
		},
		getElapsedMs(): number {
			if (running && startTime !== null) {
				return elapsedMs + Math.max(0, nowFn() - startTime);
			}
			return elapsedMs;
		},
		isRunning(): boolean {
			return running;
		},
	};
}
