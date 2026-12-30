export type WallIndex = 0 | 1 | 2 | 3;

export interface GridCoord {
	readonly row: number;
	readonly col: number;
}

export interface DirectionDelta {
	readonly dRow: -1 | 0 | 1;
	readonly dCol: -1 | 0 | 1;
	readonly wall: WallIndex;
	readonly oppositeWall: WallIndex;
}

export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';

export type RgbColor = readonly [number, number, number];

export function coordKey(row: number, col: number): string {
	return `${String(row)},${String(col)}`;
}
