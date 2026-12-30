import { describe, expect, it } from 'vitest';
import Maze, { Cell } from '../src/Maze';

describe('Maze', () => {
	it('creates grid with row/col cells and no legacy walls/x/y fields', () => {
		const maze = new Maze(160, 120, 40, 40);

		expect(maze.rows).toBe(3);
		expect(maze.cols).toBe(4);
		expect(maze.totalCells).toBe(12);
		expect(maze.numVisited).toBe(0);

		const cell = maze.getCell(2, 3);
		expect(cell).toBeInstanceOf(Cell);
		expect(cell?.row).toBe(2);
		expect(cell?.col).toBe(3);
		expect(cell?.posX).toBe(120);
		expect(cell?.posY).toBe(80);
		expect(cell?.wallVisibility).toEqual([true, true, true, true]);
		expect(cell?.isVisited).toBe(false);
		expect('walls' in (cell ?? {})).toBe(false);
		expect('x' in (cell ?? {})).toBe(false);
		expect('y' in (cell ?? {})).toBe(false);
	});

	it('throws descriptive RangeError for invalid or < 1 cell dimensions', () => {
		expect(() => new Maze(0, 120, 40, 40)).toThrow(RangeError);
		expect(() => new Maze(120, -40, 40, 40)).toThrow(RangeError);
		expect(() => new Maze(120, 120, 0, 40)).toThrow(RangeError);
		expect(() => new Maze(120, 120, 40, Number.NaN)).toThrow(RangeError);
		expect(() => new Maze(39, 120, 40, 40)).toThrow(/at least 1x1 cell/);
		expect(() => new Maze(120, 20, 40, 40)).toThrow(/at least 1x1 cell/);
	});

	it('checks integer bounds accurately', () => {
		const maze = new Maze(120, 80, 40, 40);

		expect(maze.inBounds(0, 0)).toBe(true);
		expect(maze.inBounds(1, 2)).toBe(true);
		expect(maze.inBounds(-1, 0)).toBe(false);
		expect(maze.inBounds(0, -1)).toBe(false);
		expect(maze.inBounds(2, 0)).toBe(false);
		expect(maze.inBounds(0, 3)).toBe(false);
		expect(maze.inBounds(0.5, 1)).toBe(false);
		expect(maze.getCell(2, 0)).toBeUndefined();
	});

	it('handles removeWallBetween, canMove, and neighbor queries', () => {
		const maze = new Maze(120, 120, 40, 40);

		expect(maze.canMove(0, 0, 0, 1)).toBe(false);
		expect(maze.getOpenNeighbors(0, 0)).toEqual([]);
		expect(maze.getUnvisitedNeighbors(0, 0).map((c) => [c.row, c.col])).toEqual([
			[0, 1],
			[1, 0],
		]);

		maze.removeWallBetween({ row: 0, col: 0 }, { row: 0, col: 1 });
		expect(maze.canMove(0, 0, 0, 1)).toBe(true);
		expect(maze.canMove(0, 1, 0, -1)).toBe(true);
		expect(maze.canMove(0, 0, 1, 1)).toBe(false);
		expect(maze.canMove(0, 0, 0, -1)).toBe(false);

		// Asymmetric wall state must block movement
		const target = maze.getCell(0, 1);
		if (target !== undefined) {
			target.wallVisibility[3] = true;
		}
		expect(maze.canMove(0, 0, 0, 1)).toBe(false);
		expect(maze.getOpenNeighbors(0, 0)).toEqual([]);

		maze.removeWallBetween({ row: 0, col: 0 }, { row: 0, col: 1 });
		const neighbor = maze.getCell(0, 1);
		if (neighbor !== undefined) {
			neighbor.isVisited = true;
		}
		expect(maze.getOpenNeighbors(0, 0).map((c) => [c.row, c.col])).toEqual([[0, 1]]);
		expect(maze.getUnvisitedNeighbors(0, 0).map((c) => [c.row, c.col])).toEqual([[1, 0]]);
		expect(maze.getUnvisitedNeighbors(-1, 0)).toEqual([]);

		expect(() => {
			maze.removeWallBetween({ row: 0, col: 0 }, { row: 1, col: 1 });
		}).toThrow(RangeError);
		expect(() => {
			maze.removeWallBetween({ row: 0, col: 0 }, { row: 0, col: 5 });
		}).toThrow(RangeError);
	});
});
