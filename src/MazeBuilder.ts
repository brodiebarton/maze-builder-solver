import type Maze from './Maze';
import type { Cell } from './Maze';

export default class MazeBuilder {
	private readonly maze: Maze;
	private readonly rng: () => number;
	currentCell: Cell;
	cellStack: Cell[] = [];
	isBuilding = false;

	constructor(maze: Maze, rng: () => number = Math.random) {
		this.maze = maze;
		this.rng = rng;

		const startCell = this.maze.getCell(0, 0);
		if (startCell === undefined) {
			throw new Error('Maze must contain at least one cell at (0, 0).');
		}
		this.currentCell = startCell;
		this.currentCell.isVisited = true;
		this.maze.numVisited = 1;
	}

	isComplete(): boolean {
		return this.maze.numVisited >= this.maze.totalCells;
	}

	build(): void {
		if (this.isComplete()) {
			this.isBuilding = false;
			return;
		}

		const neighbors = this.maze.getUnvisitedNeighbors(this.currentCell.row, this.currentCell.col);

		if (neighbors.length > 0) {
			const randIndex = Math.min(
				neighbors.length - 1,
				Math.max(0, Math.floor(this.rng() * neighbors.length))
			);
			const nextCell = neighbors[randIndex];
			if (nextCell !== undefined) {
				this.cellStack.push(this.currentCell);
				this.maze.removeWallBetween(this.currentCell, nextCell);
				this.currentCell = nextCell;
				this.currentCell.isVisited = true;
				this.maze.numVisited += 1;
			}
		} else {
			const backTrackCell = this.cellStack.pop();
			if (backTrackCell !== undefined) {
				this.currentCell = backTrackCell;
			}
		}

		if (this.isComplete()) {
			this.isBuilding = false;
		}
	}
}
