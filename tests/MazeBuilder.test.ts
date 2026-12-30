import { describe, expect, it } from 'vitest';
import Maze from '../src/Maze';
import MazeBuilder from '../src/MazeBuilder';
import { coordKey } from '../src/types';

function createSeededRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (1664525 * state + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function countOpenEdges(maze: Maze): number {
	let edges = 0;
	for (let row = 0; row < maze.rows; row += 1) {
		for (let col = 0; col < maze.cols; col += 1) {
			if (maze.canMove(row, col, 0, 1)) edges += 1;
			if (maze.canMove(row, col, 1, 0)) edges += 1;
		}
	}
	return edges;
}

function countReachable(maze: Maze): number {
	const visited = new Set<string>([coordKey(0, 0)]);
	const queue: Array<{ row: number; col: number }> = [{ row: 0, col: 0 }];
	let idx = 0;
	while (idx < queue.length) {
		const cur = queue[idx];
		idx += 1;
		if (cur === undefined) break;
		for (const next of maze.getOpenNeighbors(cur.row, cur.col)) {
			const k = coordKey(next.row, next.col);
			if (visited.has(k)) continue;
			visited.add(k);
			queue.push({ row: next.row, col: next.col });
		}
	}
	return visited.size;
}

describe('MazeBuilder', () => {
	it('builds a connected spanning tree on non-square grids', () => {
		const maze = new Maze(240, 160, 40, 40); // 4 rows x 6 cols
		const builder = new MazeBuilder(maze, createSeededRng(42));
		builder.isBuilding = true;

		while (!builder.isComplete()) {
			builder.build();
		}

		expect(builder.isBuilding).toBe(false);
		expect(maze.numVisited).toBe(maze.totalCells);
		expect(countOpenEdges(maze)).toBe(maze.totalCells - 1);
		expect(countReachable(maze)).toBe(maze.totalCells);
	});

	it('handles a 1x1 maze as immediately complete', () => {
		const maze = new Maze(40, 40, 40, 40);
		const builder = new MazeBuilder(maze);

		expect(builder.isComplete()).toBe(true);
		builder.isBuilding = true;
		builder.build();
		expect(builder.isBuilding).toBe(false);
		expect(builder.cellStack).toHaveLength(0);
	});

	it('does not drain cellStack when build() is called again on a completed maze', () => {
		const maze = new Maze(160, 160, 40, 40);
		const builder = new MazeBuilder(maze, createSeededRng(7));
		builder.isBuilding = true;

		while (!builder.isComplete()) {
			builder.build();
		}

		const stackLengthAfterBuild = builder.cellStack.length;
		for (let i = 0; i < 10; i += 1) {
			builder.isBuilding = true;
			builder.build();
		}

		expect(builder.cellStack.length).toBe(stackLengthAfterBuild);
		expect(builder.isBuilding).toBe(false);
	});
});
