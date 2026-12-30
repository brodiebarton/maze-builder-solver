import type AStar_Node from './AStar_Node';
import type { GameState } from './GameState';
import { STATES } from './GameState';
import type Maze from './Maze';
import type MazeSolver_AStar from './MazeSolver_AStar';
import type Player from './Player';
import type SimpleAgent from './SimpleAgent';
import type { GridCoord, RgbColor } from './types';

const WALL_COLOR = 'rgb(200, 0, 100)';
const VISITED_CELL_COLOR = 'rgb(0, 100, 100)';
const SOLVE_PATH_COLOR: RgbColor = [0, 250, 0];
const PLAYER_PATH_COLOR: RgbColor = [255, 140, 0];
const PLAYER_COLOR = 'rgb(0, 140, 186)';
const DEFAULT_NODE_COLOR: RgbColor = [100, 100, 100];
const VISITED_PADDING_PX = 8;

function rgbCss(color: RgbColor): string {
	return `rgb(${String(color[0])}, ${String(color[1])}, ${String(color[2])})`;
}

export interface RenderFrame {
	readonly maze: Maze;
	readonly state: GameState;
	readonly startNode: AStar_Node;
	readonly endNode: AStar_Node;
	readonly solver: MazeSolver_AStar;
	readonly player: Player;
	readonly agent: SimpleAgent;
	readonly showPlayer: boolean;
	readonly showAgent: boolean;
	readonly showPlayerPath: boolean;
}

export default class CanvasRenderer {
	readonly canvas: HTMLCanvasElement;
	private readonly ctx: CanvasRenderingContext2D;
	private logicalWidth = 0;
	private logicalHeight = 0;

	constructor(container: HTMLElement, width: number, height: number) {
		const canvas = document.createElement('canvas');
		const context = canvas.getContext('2d');
		if (context === null) {
			throw new Error('Failed to acquire 2D canvas rendering context.');
		}

		this.canvas = canvas;
		this.canvas.setAttribute('role', 'img');
		this.canvas.setAttribute('aria-label', 'Interactive maze grid');
		this.ctx = context;
		this.resize(width, height);
		container.replaceChildren(canvas);
	}

	resize(width: number, height: number): void {
		const dpr =
			Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
				? window.devicePixelRatio
				: 1;

		this.logicalWidth = width;
		this.logicalHeight = height;
		this.canvas.width = Math.round(width * dpr);
		this.canvas.height = Math.round(height * dpr);
		this.canvas.style.width = `${String(width)}px`;
		this.canvas.style.height = `${String(height)}px`;
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}

	clear(): void {
		this.ctx.clearRect(0, 0, this.logicalWidth, this.logicalHeight);
	}

	render(frame: RenderFrame): void {
		const { maze, state, startNode, endNode, solver, player, agent } = frame;

		this.clear();

		this.drawNodeSquare(startNode, maze.cellWidth, maze.cellHeight);
		this.drawNodeSquare(endNode, maze.cellWidth, maze.cellHeight);

		this.drawMaze(maze, state === STATES.BUILDING);

		for (const node of solver.getOpenNodes()) {
			this.drawNodeSquare(node, maze.cellWidth, maze.cellHeight);
		}
		for (const node of solver.getClosedNodes()) {
			this.drawNodeSquare(node, maze.cellWidth, maze.cellHeight);
		}
		if (state === STATES.SOLVING) {
			this.drawNodeSquare(solver.currentNode, maze.cellWidth, maze.cellHeight);
		}

		if (solver.path.length > 0) {
			this.drawPath(solver.path, SOLVE_PATH_COLOR, maze.cellWidth, maze.cellHeight);
		}

		if (frame.showPlayerPath && player.path.length > 1) {
			this.drawPath(player.path, PLAYER_PATH_COLOR, maze.cellWidth, maze.cellHeight);
		}

		if (frame.showPlayer) {
			this.drawMarker(player, PLAYER_COLOR, maze.cellWidth, maze.cellHeight);
		}

		if (frame.showAgent) {
			this.drawMarker(agent, rgbCss(agent.color), maze.cellWidth, maze.cellHeight);
		}
	}

	private drawNodeSquare(node: AStar_Node, cellWidth: number, cellHeight: number): void {
		const color = node.color ?? DEFAULT_NODE_COLOR;
		this.ctx.fillStyle = rgbCss(color);
		this.ctx.fillRect(
			node.col * cellWidth + cellWidth / 4,
			node.row * cellHeight + cellHeight / 4,
			cellWidth / 2,
			cellHeight / 2
		);
	}

	private drawMaze(maze: Maze, showVisitedFill: boolean): void {
		const { ctx } = this;

		if (showVisitedFill) {
			ctx.fillStyle = VISITED_CELL_COLOR;
			for (const row of maze.cells) {
				for (const cell of row) {
					if (!cell.isVisited) continue;
					const sizeX = Math.max(0, cell.width - VISITED_PADDING_PX * 2);
					const sizeY = Math.max(0, cell.height - VISITED_PADDING_PX * 2);
					ctx.fillRect(cell.posX + VISITED_PADDING_PX, cell.posY + VISITED_PADDING_PX, sizeX, sizeY);
				}
			}
		}

		ctx.beginPath();
		ctx.strokeStyle = WALL_COLOR;
		ctx.lineWidth = 1;

		for (const row of maze.cells) {
			for (const cell of row) {
				const x = cell.posX;
				const y = cell.posY;
				const w = cell.width;
				const h = cell.height;

				const yTop = cell.row === 0 ? y + 0.5 : y;
				const xRight = cell.col === maze.cols - 1 ? x + w - 0.5 : x + w;
				const yBottom = cell.row === maze.rows - 1 ? y + h - 0.5 : y + h;
				const xLeft = cell.col === 0 ? x + 0.5 : x;

				// top
				if (cell.wallVisibility[0]) {
					ctx.moveTo(x, yTop);
					ctx.lineTo(x + w, yTop);
				}
				// right
				if (cell.wallVisibility[1]) {
					ctx.moveTo(xRight, y);
					ctx.lineTo(xRight, y + h);
				}
				// bottom
				if (cell.wallVisibility[2]) {
					ctx.moveTo(x + w, yBottom);
					ctx.lineTo(x, yBottom);
				}
				// left
				if (cell.wallVisibility[3]) {
					ctx.moveTo(xLeft, y + h);
					ctx.lineTo(xLeft, y);
				}
			}
		}

		ctx.stroke();
	}

	private drawPath(
		path: readonly GridCoord[],
		color: RgbColor,
		cellWidth: number,
		cellHeight: number
	): void {
		const first = path[0];
		if (first === undefined) return;

		const { ctx } = this;
		ctx.beginPath();
		ctx.strokeStyle = rgbCss(color);
		ctx.lineWidth = 3;
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		ctx.moveTo(first.col * cellWidth + cellWidth / 2, first.row * cellHeight + cellHeight / 2);

		for (let i = 1; i < path.length; i += 1) {
			const step = path[i];
			if (step === undefined) continue;
			ctx.lineTo(step.col * cellWidth + cellWidth / 2, step.row * cellHeight + cellHeight / 2);
		}

		ctx.stroke();
		ctx.lineWidth = 1;
	}

	private drawMarker(
		coord: GridCoord,
		color: string,
		cellWidth: number,
		cellHeight: number
	): void {
		const { ctx } = this;
		const radius = Math.min(cellWidth, cellHeight) / 3;
		ctx.beginPath();
		ctx.fillStyle = color;
		ctx.arc(
			coord.col * cellWidth + cellWidth / 2,
			coord.row * cellHeight + cellHeight / 2,
			radius,
			0,
			Math.PI * 2
		);
		ctx.fill();
	}
}
