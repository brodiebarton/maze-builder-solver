import { describe, expect, it } from 'vitest';
import type { GameState } from '../src/GameState';
import {
	STATES,
	VALID_TRANSITIONS,
	createStateMachine,
	createStopwatch,
	getControlStates,
	getStepsPerFrame,
	isSpeedMode,
	resolveResizeClamp,
} from '../src/GameState';

describe('GameState', () => {
	it('enforces valid and invalid transitions across all 9 states', () => {
		const allStates = Object.values(STATES);
		expect(allStates).toHaveLength(9);

		for (const from of allStates) {
			for (const to of allStates) {
				const machine = createStateMachine(from);
				const allowed = VALID_TRANSITIONS[from].includes(to);
				expect(machine.canTransition(to)).toBe(allowed);
				if (allowed) {
					expect(machine.transition(to)).toBe(to);
				} else {
					expect(() => machine.transition(to)).toThrow(/Invalid maze state transition/);
				}
			}
		}

		for (const completed of [STATES.READY, STATES.WON, STATES.LOST, STATES.SOLVED]) {
			const machine = createStateMachine(completed);
			expect(() => machine.transition(STATES.BUILDING)).toThrow();
		}
		expect(() => createStateMachine(STATES.SOLVED).transition(STATES.SOLVING)).toThrow();
	});

	it('derives control disabled states and labels for all 9 states', () => {
		const expected: Readonly<
			Record<
				GameState,
				{
					buildDisabled: boolean;
					solveDisabled: boolean;
					resetDisabled: boolean;
					raceToggleDisabled: boolean;
					difficultyDisabled: boolean;
					dpadDisabled: boolean;
				}
			>
		> = {
			idle: { buildDisabled: false, solveDisabled: true, resetDisabled: true, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
			building: { buildDisabled: false, solveDisabled: true, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
			build_paused: { buildDisabled: false, solveDisabled: false, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
			ready: { buildDisabled: true, solveDisabled: false, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: false },
			playing: { buildDisabled: true, solveDisabled: true, resetDisabled: false, raceToggleDisabled: true, difficultyDisabled: true, dpadDisabled: false },
			won: { buildDisabled: true, solveDisabled: false, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
			lost: { buildDisabled: true, solveDisabled: false, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
			solving: { buildDisabled: true, solveDisabled: false, resetDisabled: false, raceToggleDisabled: true, difficultyDisabled: true, dpadDisabled: true },
			solved: { buildDisabled: true, solveDisabled: true, resetDisabled: false, raceToggleDisabled: false, difficultyDisabled: false, dpadDisabled: true },
		};

		for (const state of Object.values(STATES)) {
			const withRace = getControlStates(state, { raceEnabled: true, isSolvePaused: true });
			const exp = expected[state];
			expect(withRace.buildDisabled).toBe(exp.buildDisabled);
			expect(withRace.solveDisabled).toBe(exp.solveDisabled);
			expect(withRace.resetDisabled).toBe(exp.resetDisabled);
			expect(withRace.raceToggleDisabled).toBe(exp.raceToggleDisabled);
			expect(withRace.difficultyDisabled).toBe(exp.difficultyDisabled);
			expect(withRace.dpadDisabled).toBe(exp.dpadDisabled);

			const withoutRace = getControlStates(state, { raceEnabled: false });
			expect(withoutRace.difficultyDisabled).toBe(true);
		}

		expect(getControlStates(STATES.BUILDING).buildLabel).toBe('PAUSE');
		expect(getControlStates(STATES.BUILD_PAUSED).buildLabel).toBe('RESUME');
		expect(getControlStates(STATES.SOLVING).solveLabel).toBe('PAUSE');
		expect(getControlStates(STATES.BUILD_PAUSED, { isSolvePaused: true }).solveLabel).toBe('RESUME');
		expect(getControlStates(STATES.BUILD_PAUSED, { isSolvePaused: false }).solveLabel).toBe('SOLVE');
	});

	it('validates speed modes and steps per frame', () => {
		expect(isSpeedMode('normal')).toBe(true);
		expect(isSpeedMode('fast')).toBe(true);
		expect(isSpeedMode('instant')).toBe(true);
		expect(isSpeedMode('turbo')).toBe(false);

		expect(getStepsPerFrame('normal')).toBe(1);
		expect(getStepsPerFrame('fast')).toBe(8);
		expect(getStepsPerFrame('instant')).toBe(Number.POSITIVE_INFINITY);
	});

	it('detects resize overflow before clamping mazeCells', () => {
		expect(resolveResizeClamp(12, 8, 2)).toEqual({
			maxCells: 8,
			nextCells: 8,
			needsResize: true,
		});
		expect(resolveResizeClamp(8, 12, 2)).toEqual({
			maxCells: 12,
			nextCells: 8,
			needsResize: false,
		});
		expect(resolveResizeClamp(1, 1, 2)).toEqual({
			maxCells: 2,
			nextCells: 2,
			needsResize: false,
		});
	});

	it('preserves elapsed time across stopwatch pause and resume cycles', () => {
		let now = 1000;
		const sw = createStopwatch(() => now);
		expect(sw.isRunning()).toBe(false);

		sw.start();
		expect(sw.isRunning()).toBe(true);
		now += 150;
		expect(sw.getElapsedMs()).toBe(150);

		sw.pause();
		expect(sw.isRunning()).toBe(false);
		now += 500;
		expect(sw.getElapsedMs()).toBe(150);

		sw.start();
		now += 100;
		sw.pause();
		expect(sw.getElapsedMs()).toBe(250);

		sw.reset();
		expect(sw.getElapsedMs()).toBe(0);
	});
});
