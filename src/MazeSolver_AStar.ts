import type Maze from './Maze';
import AStar_Node from './AStar_Node';
import type { GridCoord, RgbColor } from './types';
import { coordKey } from './types';

const EXPLORED_NODE_COLOR: RgbColor = [100, 100, 100];

export default class MazeSolver_AStar {
	readonly start: AStar_Node;
	readonly goal: AStar_Node;
	private readonly openMap = new Map<string, AStar_Node>();
	private readonly closedSet = new Set<string>();
	private readonly closedNodes: AStar_Node[] = [];
	path: AStar_Node[] = [];
	currentNode: AStar_Node;
	isSolving = false;
	isSolved = false;
	hasNoPath = false;

	constructor(start: AStar_Node, goal: AStar_Node) {
		this.start = start;
		this.goal = goal;
		this.currentNode = start;
		this.reset();
	}

	reset(): void {
		this.openMap.clear();
		this.closedSet.clear();
		this.closedNodes.length = 0;
		this.path = [];

		this.start.gScore = 0;
		this.start.cameFrom = null;
		this.start.hScore = this.calcHScore(this.start, this.goal);
		this.start.fScore = this.calcFScore(this.start);

		this.openMap.set(coordKey(this.start.row, this.start.col), this.start);
		this.currentNode = this.start;
		this.isSolving = false;
		this.isSolved = false;
		this.hasNoPath = false;
	}

	get openCount(): number {
		return this.openMap.size;
	}

	get closedCount(): number {
		return this.closedNodes.length;
	}

	getOpenNodes(): Iterable<AStar_Node> {
		return this.openMap.values();
	}

	getClosedNodes(): readonly AStar_Node[] {
		return this.closedNodes;
	}

	getOpenNode(row: number, col: number): AStar_Node | undefined {
		return this.openMap.get(coordKey(row, col));
	}

	calcHScore(node: GridCoord, goal: GridCoord): number {
		return Math.abs(node.row - goal.row) + Math.abs(node.col - goal.col);
	}

	calcFScore(node: AStar_Node): number {
		return node.gScore + node.hScore;
	}

	constructPath(node: AStar_Node): void {
		const built: AStar_Node[] = [];
		let cursor: AStar_Node | null = node;
		while (cursor !== null) {
			built.push(cursor);
			cursor = cursor.cameFrom;
		}
		built.reverse();
		this.path = built;
	}

	solve(maze: Maze): void {
		if (this.isSolved) {
			this.isSolving = false;
			return;
		}

		if (this.openMap.size === 0) {
			this.isSolving = false;
			this.hasNoPath = true;
			return;
		}

		let current: AStar_Node | undefined;
		for (const candidate of this.openMap.values()) {
			if (current === undefined || candidate.fScore < current.fScore) {
				current = candidate;
			}
		}

		if (current === undefined) {
			this.isSolving = false;
			this.hasNoPath = true;
			return;
		}

		this.currentNode = current;

		if (current.row === this.goal.row && current.col === this.goal.col) {
			this.isSolving = false;
			this.isSolved = true;
			this.constructPath(current);
			return;
		}

		const currentKey = coordKey(current.row, current.col);
		this.openMap.delete(currentKey);
		this.closedSet.add(currentKey);
		this.closedNodes.push(current);

		const neighbors = maze.getOpenNeighbors(current.row, current.col);
		for (const neighbor of neighbors) {
			const neighborKey = coordKey(neighbor.row, neighbor.col);
			if (this.closedSet.has(neighborKey)) {
				continue;
			}

			const tentativeG = current.gScore + 1;
			const existing = this.openMap.get(neighborKey);

			if (existing === undefined) {
				const nextNode = new AStar_Node(neighbor.row, neighbor.col);
				nextNode.color = EXPLORED_NODE_COLOR;
				nextNode.cameFrom = current;
				nextNode.gScore = tentativeG;
				nextNode.hScore = this.calcHScore(nextNode, this.goal);
				nextNode.fScore = this.calcFScore(nextNode);
				this.openMap.set(neighborKey, nextNode);
			} else if (tentativeG < existing.gScore) {
				existing.cameFrom = current;
				existing.gScore = tentativeG;
				existing.hScore = this.calcHScore(existing, this.goal);
				existing.fScore = this.calcFScore(existing);
			}
		}
	}
}
