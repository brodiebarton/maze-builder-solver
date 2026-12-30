import type Maze from './Maze';
import { CARDINAL_DIRECTIONS } from './Maze';
import type { Difficulty, GridCoord, RgbColor } from './types';
import { coordKey } from './types';

export const MAX_DELTA_MS = 100;

export interface DifficultySetting {
	readonly moveIntervalMs: number;
	readonly strategy: 'wander' | 'wallFollow' | 'shortest';
}

export const DIFFICULTY_SETTINGS: Readonly<Record<Difficulty, DifficultySetting>> = {
	easy: { moveIntervalMs: 420, strategy: 'wander' },
	medium: { moveIntervalMs: 280, strategy: 'wallFollow' },
	hard: { moveIntervalMs: 160, strategy: 'shortest' },
	extreme: { moveIntervalMs: 100, strategy: 'shortest' },
};

export function isDifficulty(value: string): value is Difficulty {
	return Object.hasOwn(DIFFICULTY_SETTINGS, value);
}

export default class SimpleAgent implements GridCoord {
	row: number;
	col: number;
	difficulty: Difficulty;
	readonly color: RgbColor = [220, 70, 70];
	path: GridCoord[] = [];
	pathIndex = 0;
	accumulatorMs = 0;
	hasFinished = false;
	isRacing = false;
	facing = 1; // 0 up, 1 right, 2 down, 3 left
	private readonly rng: () => number;

	constructor(
		row: number,
		col: number,
		difficulty: Difficulty = 'medium',
		rng: () => number = Math.random
	) {
		this.row = row;
		this.col = col;
		this.difficulty = difficulty;
		this.rng = rng;
	}

	setDifficulty(difficulty: Difficulty): void {
		this.difficulty = difficulty;
	}

	reset(start: GridCoord): void {
		this.row = start.row;
		this.col = start.col;
		this.path = [];
		this.pathIndex = 0;
		this.accumulatorMs = 0;
		this.hasFinished = false;
		this.isRacing = false;
		this.facing = 1;
	}

	startRace(maze: Maze, goal: GridCoord): void {
		this.isRacing = true;
		this.hasFinished = false;
		this.accumulatorMs = 0;
		this.path = this.buildPath(maze, goal);
		this.pathIndex = 0;
		const first = this.path[0];
		if (first !== undefined) {
			this.row = first.row;
			this.col = first.col;
		}
	}

	buildPath(maze: Maze, goal: GridCoord): GridCoord[] {
		const settings = DIFFICULTY_SETTINGS[this.difficulty];
		if (settings.strategy === 'wander') {
			return this.buildWanderPath(maze, goal);
		}
		if (settings.strategy === 'wallFollow') {
			return this.buildWallFollowPath(maze, goal);
		}
		return this.buildShortestPath(maze, { row: this.row, col: this.col }, goal);
	}

	buildShortestPath(maze: Maze, start: GridCoord, goal: GridCoord): GridCoord[] {
		const startPos: GridCoord = { row: start.row, col: start.col };
		const queue: GridCoord[] = [startPos];
		let queueIndex = 0;
		const cameFrom = new Map<string, GridCoord | null>();
		cameFrom.set(coordKey(startPos.row, startPos.col), null);

		while (queueIndex < queue.length) {
			const current = queue[queueIndex];
			queueIndex += 1;
			if (current === undefined) break;

			if (current.row === goal.row && current.col === goal.col) {
				return this.reconstructPath(cameFrom, current);
			}

			for (const next of maze.getOpenNeighbors(current.row, current.col)) {
				const nextKey = coordKey(next.row, next.col);
				if (cameFrom.has(nextKey)) continue;
				cameFrom.set(nextKey, current);
				queue.push({ row: next.row, col: next.col });
			}
		}

		return [startPos];
	}

	buildWallFollowPath(maze: Maze, goal: GridCoord): GridCoord[] {
		const path: GridCoord[] = [{ row: this.row, col: this.col }];
		let row = this.row;
		let col = this.col;
		let facing = this.facing;
		const visitedTurns = new Set<string>();
		const maxSteps = maze.totalCells * 8;

		for (let step = 0; step < maxSteps; step += 1) {
			if (row === goal.row && col === goal.col) break;

			const turns = [(facing + 3) % 4, facing, (facing + 1) % 4, (facing + 2) % 4];
			let moved = false;

			for (const turn of turns) {
				const delta = CARDINAL_DIRECTIONS[turn];
				if (delta === undefined) continue;
				if (maze.canMove(row, col, delta.dRow, delta.dCol)) {
					row += delta.dRow;
					col += delta.dCol;
					facing = turn;
					path.push({ row, col });
					moved = true;
					break;
				}
			}

			if (!moved) break;

			const marker = `${String(row)},${String(col)},${String(facing)}`;
			if (visitedTurns.has(marker) && path.length > maze.totalCells) break;
			visitedTurns.add(marker);
		}

		const last = path[path.length - 1];
		if (last === undefined || last.row !== goal.row || last.col !== goal.col) {
			return this.buildShortestPath(maze, { row: this.row, col: this.col }, goal);
		}
		return path;
	}

	buildWanderPath(maze: Maze, goal: GridCoord): GridCoord[] {
		const shortest = this.buildShortestPath(maze, { row: this.row, col: this.col }, goal);
		const path: GridCoord[] = [{ row: this.row, col: this.col }];
		let row = this.row;
		let col = this.col;
		const maxSteps = Math.max(shortest.length * 3, maze.totalCells);

		for (let step = 0; step < maxSteps; step += 1) {
			if (row === goal.row && col === goal.col) break;

			const neighbors = maze.getOpenNeighbors(row, col);
			if (neighbors.length === 0) break;

			let next: GridCoord | undefined;
			if (this.rng() < 0.55) {
				const sorted = [...neighbors].sort((a, b) => {
					const da = Math.abs(a.row - goal.row) + Math.abs(a.col - goal.col);
					const db = Math.abs(b.row - goal.row) + Math.abs(b.col - goal.col);
					return da - db;
				});
				next = sorted[0];
			} else {
				const index = Math.min(
					neighbors.length - 1,
					Math.max(0, Math.floor(this.rng() * neighbors.length))
				);
				next = neighbors[index];
			}

			if (next === undefined) break;
			row = next.row;
			col = next.col;
			path.push({ row, col });
		}

		const last = path[path.length - 1];
		if (last === undefined || last.row !== goal.row || last.col !== goal.col) {
			const finish = this.buildShortestPath(maze, { row, col }, goal);
			return path.concat(finish.slice(1));
		}
		return path;
	}

	private reconstructPath(
		cameFrom: ReadonlyMap<string, GridCoord | null>,
		end: GridCoord
	): GridCoord[] {
		const path: GridCoord[] = [];
		let current: GridCoord | null = end;
		while (current !== null) {
			path.push({ row: current.row, col: current.col });
			current = cameFrom.get(coordKey(current.row, current.col)) ?? null;
		}
		path.reverse();
		return path;
	}

	update(deltaMs: number): boolean {
		if (!this.isRacing || this.hasFinished || this.path.length === 0) return false;
		if (!Number.isFinite(deltaMs) || deltaMs <= 0) return false;

		const settings = DIFFICULTY_SETTINGS[this.difficulty];
		const clampedDeltaMs = Math.min(deltaMs, MAX_DELTA_MS);
		this.accumulatorMs += clampedDeltaMs;

		let moved = false;
		while (this.accumulatorMs >= settings.moveIntervalMs && !this.hasFinished) {
			this.accumulatorMs -= settings.moveIntervalMs;
			if (this.pathIndex < this.path.length - 1) {
				this.pathIndex += 1;
				const nextPos = this.path[this.pathIndex];
				if (nextPos !== undefined) {
					this.row = nextPos.row;
					this.col = nextPos.col;
					moved = true;
				}
			}
			if (this.pathIndex >= this.path.length - 1) {
				this.hasFinished = true;
				this.isRacing = false;
			}
		}
		return moved;
	}

	hasReachedGoal(goal: GridCoord): boolean {
		return this.row === goal.row && this.col === goal.col;
	}
}
