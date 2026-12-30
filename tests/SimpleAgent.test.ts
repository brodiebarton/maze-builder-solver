import { describe, expect, it } from 'vitest';
import Maze from '../src/Maze';
import MazeBuilder from '../src/MazeBuilder';
import SimpleAgent, { DIFFICULTY_SETTINGS, MAX_DELTA_MS, isDifficulty } from '../src/SimpleAgent';
import type { Difficulty, GridCoord } from '../src/types';

function createSeededRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (1664525 * state + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function buildCompleteMaze(cols: number, rows: number, seed: number): Maze {
	const maze = new Maze(cols * 40, rows * 40, 40, 40);
	const builder = new MazeBuilder(maze, createSeededRng(seed));
	while (!builder.isComplete()) {
		builder.build();
	}
	return maze;
}

function assertValidPath(
	maze: Maze,
	path: readonly GridCoord[],
	start: GridCoord,
	goal: GridCoord
): void {
	expect(path.length).toBeGreaterThanOrEqual(1);
	expect(path[0]).toEqual(start);
	expect(path[path.length - 1]).toEqual(goal);
	for (let i = 1; i < path.length; i += 1) {
		const prev = path[i - 1];
		const curr = path[i];
		if (prev === undefined || curr === undefined) continue;
		expect(Math.abs(curr.row - prev.row) + Math.abs(curr.col - prev.col)).toBe(1);
		expect(maze.canMove(prev.row, prev.col, curr.row - prev.row, curr.col - prev.col)).toBe(true);
	}
}

describe('SimpleAgent', () => {
	it.each<Difficulty>(['easy', 'medium', 'hard', 'extreme'])(
		'plans a valid path and reaches goal on %s difficulty',
		(difficulty) => {
			const maze = buildCompleteMaze(5, 5, 21);
			const start: GridCoord = { row: 0, col: 0 };
			const goal: GridCoord = { row: 4, col: 4 };
			const agent = new SimpleAgent(start.row, start.col, difficulty, createSeededRng(7));

			agent.startRace(maze, goal);
			assertValidPath(maze, agent.path, start, goal);

			const interval = DIFFICULTY_SETTINGS[difficulty].moveIntervalMs;
			let ticks = 0;
			while (agent.isRacing && ticks < agent.path.length * 10) {
				agent.update(Math.min(MAX_DELTA_MS, interval));
				ticks += 1;
			}

			expect(agent.hasFinished).toBe(true);
			expect(agent.hasReachedGoal(goal)).toBe(true);
		}
	);

	it('clamps deltaMs to MAX_DELTA_MS and ignores non-positive/non-finite deltas', () => {
		const maze = buildCompleteMaze(5, 5, 11);
		const goal: GridCoord = { row: 4, col: 4 };
		const agent = new SimpleAgent(0, 0, 'extreme', createSeededRng(1));
		agent.startRace(maze, goal);

		expect(agent.path.length).toBeGreaterThan(2);
		expect(agent.update(-50)).toBe(false);
		expect(agent.update(0)).toBe(false);
		expect(agent.update(Number.NaN)).toBe(false);
		expect(agent.update(Number.POSITIVE_INFINITY)).toBe(false);
		expect(agent.pathIndex).toBe(0);

		agent.update(10_000);
		expect(agent.pathIndex).toBe(1);
	});

	it('computes shortest path from explicit start without mutating agent position', () => {
		const maze = buildCompleteMaze(5, 5, 31);
		const goal: GridCoord = { row: 4, col: 4 };
		const agent = new SimpleAgent(0, 0, 'hard');
		const altStart: GridCoord = { row: 0, col: 1 };

		const path = agent.buildShortestPath(maze, altStart, goal);
		assertValidPath(maze, path, altStart, goal);
		expect(agent.row).toBe(0);
		expect(agent.col).toBe(0);
	});

	it('falls back to shortest path when wander/wall-follow cannot reach disconnected goal', () => {
		const isolated = new Maze(120, 120, 40, 40);
		const goal: GridCoord = { row: 2, col: 2 };

		const medium = new SimpleAgent(0, 0, 'medium');
		expect(medium.buildWallFollowPath(isolated, goal)).toEqual([{ row: 0, col: 0 }]);

		const easy = new SimpleAgent(0, 0, 'easy', createSeededRng(3));
		expect(easy.buildWanderPath(isolated, goal)).toEqual([{ row: 0, col: 0 }]);
	});

	it('validates difficulty names and resets cleanly', () => {
		expect(isDifficulty('easy')).toBe(true);
		expect(isDifficulty('extreme')).toBe(true);
		expect(isDifficulty('impossible')).toBe(false);

		const agent = new SimpleAgent(2, 2, 'easy');
		agent.setDifficulty('hard');
		expect(agent.difficulty).toBe('hard');
		agent.reset({ row: 0, col: 0 });
		expect(agent.row).toBe(0);
		expect(agent.col).toBe(0);
		expect(agent.path).toEqual([]);
		expect(agent.isRacing).toBe(false);
		expect(agent.hasFinished).toBe(false);
	});
});
