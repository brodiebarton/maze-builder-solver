import { describe, expect, it } from 'vitest';
import Maze from '../src/Maze';
import Player from '../src/Player';

describe('Player', () => {
	it('blocks movement across walls and bounds and tracks valid moves', () => {
		const maze = new Maze(120, 80, 40, 40); // 2 rows x 3 cols
		maze.removeWallBetween({ row: 0, col: 0 }, { row: 0, col: 1 });
		maze.removeWallBetween({ row: 0, col: 1 }, { row: 1, col: 1 });
		maze.removeWallBetween({ row: 1, col: 1 }, { row: 1, col: 2 });

		const player = new Player(0, 0);
		expect(player.move(maze, -1, 0)).toBe(false); // out of bounds
		expect(player.move(maze, 1, 0)).toBe(false); // blocked by wall
		expect(player.moveCount).toBe(0);

		expect(player.move(maze, 0, 1)).toBe(true);
		expect(player.move(maze, 1, 0)).toBe(true);
		expect(player.move(maze, 0, 1)).toBe(true);
		expect(player.moveCount).toBe(3);
		expect(player.path).toEqual([
			{ row: 0, col: 0 },
			{ row: 0, col: 1 },
			{ row: 1, col: 1 },
			{ row: 1, col: 2 },
		]);
		expect(player.hasReachedGoal({ row: 1, col: 2 })).toBe(true);

		player.reset({ row: 0, col: 0 });
		expect(player.row).toBe(0);
		expect(player.col).toBe(0);
		expect(player.moveCount).toBe(0);
		expect(player.path).toEqual([{ row: 0, col: 0 }]);
		expect(player.hasReachedGoal({ row: 1, col: 2 })).toBe(false);
	});
});
