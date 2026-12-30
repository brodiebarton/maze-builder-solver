import type { GridCoord, RgbColor } from './types';

export default class AStar_Node implements GridCoord {
	readonly row: number;
	readonly col: number;
	cameFrom: AStar_Node | null = null;
	gScore = 0;
	hScore = 0;
	fScore = 0;
	color: RgbColor | null = null;

	constructor(row: number, col: number) {
		this.row = row;
		this.col = col;
	}
}
