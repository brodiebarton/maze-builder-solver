import type Maze from './Maze';
import type { GridCoord } from './types';

export default class Player implements GridCoord {
	row: number;
	col: number;
	path: GridCoord[];
	moveCount = 0;

	constructor(row: number, col: number) {
		this.row = row;
		this.col = col;
		this.path = [{ row, col }];
	}

	reset(start: GridCoord): void {
		this.row = start.row;
		this.col = start.col;
		this.path = [{ row: start.row, col: start.col }];
		this.moveCount = 0;
	}

	canMove(maze: Maze, dRow: number, dCol: number): boolean {
		return maze.canMove(this.row, this.col, dRow, dCol);
	}

	move(maze: Maze, dRow: number, dCol: number): boolean {
		if (!this.canMove(maze, dRow, dCol)) return false;
		this.row += dRow;
		this.col += dCol;
		this.path.push({ row: this.row, col: this.col });
		this.moveCount += 1;
		return true;
	}

	hasReachedGoal(goal: GridCoord): boolean {
		return this.row === goal.row && this.col === goal.col;
	}
}
