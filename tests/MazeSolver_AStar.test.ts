import { describe, expect, it } from 'vitest';
import AStar_Node from '../src/AStar_Node';
import Maze from '../src/Maze';
import MazeBuilder from '../src/MazeBuilder';
import MazeSolver_AStar from '../src/MazeSolver_AStar';
import type { GridCoord } from '../src/types';

function createSeededRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (1664525 * state + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function assertValidPath(
	maze: Maze,
	path: readonly GridCoord[],
	start: GridCoord,
	goal: GridCoord
): void {
	expect(path.length).toBeGreaterThanOrEqual(1);
	expect(path[0]).toMatchObject({ row: start.row, col: start.col });
	expect(path[path.length - 1]).toMatchObject({ row: goal.row, col: goal.col });
	for (let i = 1; i < path.length; i += 1) {
		const prev = path[i - 1];
		const curr = path[i];
		expect(prev).toBeDefined();
		expect(curr).toBeDefined();
		if (prev === undefined || curr === undefined) continue;
		expect(Math.abs(curr.row - prev.row) + Math.abs(curr.col - prev.col)).toBe(1);
		expect(maze.canMove(prev.row, prev.col, curr.row - prev.row, curr.col - prev.col)).toBe(true);
	}
}

function buildLoopedMaze(): Maze {
	const maze = new Maze(160, 120, 40, 40); // 3 rows x 4 cols
	// Longer corridor: (2,0)-(2,1)-(2,2)-(1,2)-(1,1) => g(1,1)=4
	maze.removeWallBetween({ row: 2, col: 0 }, { row: 2, col: 1 });
	maze.removeWallBetween({ row: 2, col: 1 }, { row: 2, col: 2 });
	maze.removeWallBetween({ row: 2, col: 2 }, { row: 1, col: 2 });
	maze.removeWallBetween({ row: 1, col: 2 }, { row: 1, col: 1 });
	// Shorter corridor: (2,0)-(1,0)-(1,1) => g(1,1)=2
	maze.removeWallBetween({ row: 2, col: 0 }, { row: 1, col: 0 });
	maze.removeWallBetween({ row: 1, col: 0 }, { row: 1, col: 1 });
	// Exit corridor: (1,1)-(0,1)-(0,2)-(0,3)-(1,3)
	maze.removeWallBetween({ row: 1, col: 1 }, { row: 0, col: 1 });
	maze.removeWallBetween({ row: 0, col: 1 }, { row: 0, col: 2 });
	maze.removeWallBetween({ row: 0, col: 2 }, { row: 0, col: 3 });
	maze.removeWallBetween({ row: 0, col: 3 }, { row: 1, col: 3 });
	return maze;
}

function runSolver(solver: MazeSolver_AStar, maze: Maze, maxSteps = 500): void {
	for (let step = 0; step < maxSteps; step += 1) {
		solver.solve(maze);
		if (!solver.isSolving) {
			return;
		}
	}
	throw new Error(`Solver did not terminate within ${String(maxSteps)} steps.`);
}

class DelayedShortcutSolver extends MazeSolver_AStar {
	override calcHScore(node: GridCoord, goal: GridCoord): number {
		if (node.row === 1 && node.col === 0) {
			return 5;
		}
		return super.calcHScore(node, goal);
	}
}

describe('MazeSolver_AStar', () => {
	it('solves a perfect maze and returns a valid contiguous start-to-goal path', () => {
		const maze = new Maze(200, 200, 40, 40);
		const builder = new MazeBuilder(maze, createSeededRng(123));
		while (!builder.isComplete()) {
			builder.build();
		}

		const start = new AStar_Node(0, 0);
		const goal = new AStar_Node(4, 4);
		const solver = new MazeSolver_AStar(start, goal);
		solver.isSolving = true;

		runSolver(solver, maze);

		expect(solver.isSolved).toBe(true);
		expect(solver.hasNoPath).toBe(false);
		assertValidPath(maze, solver.path, start, goal);
	});

	it('handles trivial start === goal', () => {
		const maze = new Maze(80, 80, 40, 40);
		const start = new AStar_Node(0, 0);
		const goal = new AStar_Node(0, 0);
		const solver = new MazeSolver_AStar(start, goal);
		solver.isSolving = true;
		solver.solve(maze);

		expect(solver.isSolved).toBe(true);
		expect(solver.isSolving).toBe(false);
		expect(solver.path).toHaveLength(1);
		assertValidPath(maze, solver.path, start, goal);
	});

	it('relaxes an existing open-map node in place for the optimal path on a looped maze', () => {
		const maze = buildLoopedMaze();
		const start = new AStar_Node(2, 0);
		const goal = new AStar_Node(1, 3);
		const solver = new DelayedShortcutSolver(start, goal);
		solver.isSolving = true;

		// Expand (2,0), (2,1), (2,2), (1,2) so (1,1) enters openMap with gScore=4 before (1,0) expands
		for (let i = 0; i < 4; i += 1) {
			solver.solve(maze);
		}
		const queuedBefore = solver.getOpenNode(1, 1);
		expect(queuedBefore).toBeDefined();
		expect(queuedBefore?.gScore).toBe(4);

		// Next step pops (1,0) (f=6, tied with (1,1) but inserted earlier) and relaxes (1,1) to gScore=2
		solver.solve(maze);
		const queuedAfter = solver.getOpenNode(1, 1);
		expect(queuedAfter).toBe(queuedBefore);
		expect(queuedAfter?.gScore).toBe(2);
		expect(queuedAfter?.fScore).toBe(4);
		expect(queuedAfter?.cameFrom).toMatchObject({ row: 1, col: 0 });
		expect([...solver.getOpenNodes()].filter((n) => n.row === 1 && n.col === 1)).toHaveLength(1);

		runSolver(solver, maze);

		expect(solver.isSolved).toBe(true);
		expect(solver.path).toHaveLength(7);
		assertValidPath(maze, solver.path, start, goal);
	});

	it('stops cleanly on a partial/unsolvable maze and recovers after full build + reset', () => {
		const maze = new Maze(200, 200, 40, 40);
		const builder = new MazeBuilder(maze, createSeededRng(99));
		for (let i = 0; i < 3; i += 1) {
			builder.build();
		}

		const start = new AStar_Node(0, 0);
		const goal = new AStar_Node(4, 4);
		const solver = new MazeSolver_AStar(start, goal);
		solver.isSolving = true;

		runSolver(solver, maze, 200);

		expect(solver.isSolving).toBe(false);
		expect(solver.isSolved).toBe(false);
		expect(solver.hasNoPath).toBe(true);
		expect(solver.path).toHaveLength(0);
		expect(solver.openCount).toBe(0);

		while (!builder.isComplete()) {
			builder.build();
		}

		solver.reset();
		solver.isSolving = true;
		runSolver(solver, maze);

		expect(solver.isSolved).toBe(true);
		expect(solver.hasNoPath).toBe(false);
		assertValidPath(maze, solver.path, start, goal);
	});

	it('does not append duplicate path entries on re-solve or repeated constructPath', () => {
		const maze = new Maze(160, 160, 40, 40);
		const builder = new MazeBuilder(maze, createSeededRng(5));
		while (!builder.isComplete()) {
			builder.build();
		}

		const start = new AStar_Node(0, 0);
		const goal = new AStar_Node(3, 3);
		const solver = new MazeSolver_AStar(start, goal);
		solver.isSolving = true;
		runSolver(solver, maze);

		const initialLen = solver.path.length;
		solver.solve(maze);
		expect(solver.path).toHaveLength(initialLen);
		solver.constructPath(solver.currentNode);
		expect(solver.path).toHaveLength(initialLen);
	});
});
