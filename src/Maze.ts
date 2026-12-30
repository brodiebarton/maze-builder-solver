import type { DirectionDelta, GridCoord } from './types';

export const CARDINAL_DIRECTIONS: readonly DirectionDelta[] = [
	{ dRow: -1, dCol: 0, wall: 0, oppositeWall: 2 }, // top
	{ dRow: 0, dCol: 1, wall: 1, oppositeWall: 3 }, // right
	{ dRow: 1, dCol: 0, wall: 2, oppositeWall: 0 }, // bottom
	{ dRow: 0, dCol: -1, wall: 3, oppositeWall: 1 }, // left
];

function assertPositiveFinite(name: string, value: number): void {
	if (!Number.isFinite(value) || value <= 0) {
		throw new RangeError(`${name} must be a finite positive number; received ${String(value)}.`);
	}
}

function findDirection(dRow: number, dCol: number): DirectionDelta | undefined {
	return CARDINAL_DIRECTIONS.find((dir) => dir.dRow === dRow && dir.dCol === dCol);
}

export class Cell implements GridCoord {
	readonly row: number;
	readonly col: number;
	readonly width: number;
	readonly height: number;
	readonly posX: number;
	readonly posY: number;
	wallVisibility: [boolean, boolean, boolean, boolean] = [true, true, true, true];
	isVisited = false;

	constructor(row: number, col: number, width: number, height: number) {
		this.row = row;
		this.col = col;
		this.width = width;
		this.height = height;
		this.posX = col * width;
		this.posY = row * height;
	}
}

export default class Maze {
	readonly width: number;
	readonly height: number;
	readonly cellWidth: number;
	readonly cellHeight: number;
	readonly rows: number;
	readonly cols: number;
	readonly totalCells: number;
	readonly cells: Cell[][];
	numVisited = 0;

	constructor(width: number, height: number, cellWidth: number, cellHeight: number) {
		assertPositiveFinite('Maze width', width);
		assertPositiveFinite('Maze height', height);
		assertPositiveFinite('Cell width', cellWidth);
		assertPositiveFinite('Cell height', cellHeight);

		const cols = Math.floor(width / cellWidth);
		const rows = Math.floor(height / cellHeight);
		if (cols < 1 || rows < 1) {
			throw new RangeError(
				`Maze dimensions must fit at least 1x1 cell; computed ${String(rows)}x${String(cols)}.`
			);
		}

		this.width = width;
		this.height = height;
		this.cellWidth = cellWidth;
		this.cellHeight = cellHeight;
		this.rows = rows;
		this.cols = cols;
		this.totalCells = rows * cols;
		this.cells = [];

		for (let row = 0; row < rows; row += 1) {
			const rowCells: Cell[] = [];
			for (let col = 0; col < cols; col += 1) {
				rowCells.push(new Cell(row, col, cellWidth, cellHeight));
			}
			this.cells.push(rowCells);
		}
	}

	inBounds(row: number, col: number): boolean {
		return (
			Number.isInteger(row) &&
			Number.isInteger(col) &&
			row >= 0 &&
			col >= 0 &&
			row < this.rows &&
			col < this.cols
		);
	}

	getCell(row: number, col: number): Cell | undefined {
		if (!this.inBounds(row, col)) return undefined;
		return this.cells[row]?.[col];
	}

	canMove(row: number, col: number, dRow: number, dCol: number): boolean {
		const dir = findDirection(dRow, dCol);
		if (dir === undefined) return false;

		const from = this.getCell(row, col);
		const to = this.getCell(row + dRow, col + dCol);
		if (from === undefined || to === undefined) return false;

		return !from.wallVisibility[dir.wall] && !to.wallVisibility[dir.oppositeWall];
	}

	getOpenNeighbors(row: number, col: number): Cell[] {
		const neighbors: Cell[] = [];
		for (const dir of CARDINAL_DIRECTIONS) {
			if (this.canMove(row, col, dir.dRow, dir.dCol)) {
				const neighbor = this.getCell(row + dir.dRow, col + dir.dCol);
				if (neighbor !== undefined) {
					neighbors.push(neighbor);
				}
			}
		}
		return neighbors;
	}

	getUnvisitedNeighbors(row: number, col: number): Cell[] {
		if (!this.inBounds(row, col)) return [];
		const neighbors: Cell[] = [];
		for (const dir of CARDINAL_DIRECTIONS) {
			const neighbor = this.getCell(row + dir.dRow, col + dir.dCol);
			if (neighbor !== undefined && !neighbor.isVisited) {
				neighbors.push(neighbor);
			}
		}
		return neighbors;
	}

	removeWallBetween(a: GridCoord, b: GridCoord): void {
		const from = this.getCell(a.row, a.col);
		const to = this.getCell(b.row, b.col);
		if (from === undefined || to === undefined) {
			throw new RangeError(
				`Cannot remove wall for out-of-bounds cell(s): (${String(a.row)},${String(a.col)}) <-> (${String(b.row)},${String(b.col)}).`
			);
		}

		const dir = findDirection(b.row - a.row, b.col - a.col);
		if (dir === undefined) {
			throw new RangeError(
				`Cells are not cardinally adjacent: (${String(a.row)},${String(a.col)}) <-> (${String(b.row)},${String(b.col)}).`
			);
		}

		from.wallVisibility[dir.wall] = false;
		to.wallVisibility[dir.oppositeWall] = false;
	}
}
