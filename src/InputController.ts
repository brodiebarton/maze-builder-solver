export type MoveDirectionName = 'up' | 'right' | 'down' | 'left';

export const DIRECTION_DELTAS: Readonly<Record<MoveDirectionName, readonly [number, number]>> = {
	up: [-1, 0],
	right: [0, 1],
	down: [1, 0],
	left: [0, -1],
};

const KEY_TO_DIRECTION: ReadonlyMap<string, MoveDirectionName> = new Map<string, MoveDirectionName>([
	['ArrowUp', 'up'],
	['w', 'up'],
	['W', 'up'],
	['ArrowRight', 'right'],
	['d', 'right'],
	['D', 'right'],
	['ArrowDown', 'down'],
	['s', 'down'],
	['S', 'down'],
	['ArrowLeft', 'left'],
	['a', 'left'],
	['A', 'left'],
]);

export const DEFAULT_MIN_SWIPE_PX = 24;

export function isMoveDirectionName(value: string): value is MoveDirectionName {
	return Object.hasOwn(DIRECTION_DELTAS, value);
}

export function keyToDirection(key: string): MoveDirectionName | null {
	return KEY_TO_DIRECTION.get(key) ?? null;
}

export function resolveSwipeDirection(
	deltaX: number,
	deltaY: number,
	minDistancePx = DEFAULT_MIN_SWIPE_PX
): MoveDirectionName | null {
	if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
		return null;
	}

	const absX = Math.abs(deltaX);
	const absY = Math.abs(deltaY);
	if (Math.max(absX, absY) < minDistancePx) {
		return null;
	}

	if (absX >= absY) {
		return deltaX > 0 ? 'right' : 'left';
	}
	return deltaY > 0 ? 'down' : 'up';
}

export function isEditableElement(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export interface InputControllerOptions {
	readonly swipeSurface: HTMLElement;
	readonly dpadButtons: readonly HTMLButtonElement[];
	readonly canAcceptMove: () => boolean;
	readonly onMove: (dRow: number, dCol: number) => void;
	readonly minSwipePx?: number;
}

export function attachInputController(options: InputControllerOptions): () => void {
	const { swipeSurface, dpadButtons, canAcceptMove, onMove } = options;
	const minSwipePx = options.minSwipePx ?? DEFAULT_MIN_SWIPE_PX;

	let activePointerId: number | null = null;
	let startX = 0;
	let startY = 0;

	const dispatchDirection = (direction: MoveDirectionName): void => {
		const [dRow, dCol] = DIRECTION_DELTAS[direction];
		onMove(dRow, dCol);
	};

	const onKeyDown = (event: KeyboardEvent): void => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (isEditableElement(event.target) || isEditableElement(document.activeElement)) return;
		if (!canAcceptMove()) return;

		const direction = keyToDirection(event.key);
		if (direction === null) return;

		event.preventDefault();
		dispatchDirection(direction);
	};

	const onPointerDown = (event: PointerEvent): void => {
		if (!event.isPrimary) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (!canAcceptMove()) return;

		activePointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
	};

	const onPointerUp = (event: PointerEvent): void => {
		if (activePointerId !== event.pointerId) return;
		activePointerId = null;

		if (!canAcceptMove()) return;
		const direction = resolveSwipeDirection(
			event.clientX - startX,
			event.clientY - startY,
			minSwipePx
		);
		if (direction === null) return;

		dispatchDirection(direction);
	};

	const onPointerCancel = (event: PointerEvent): void => {
		if (activePointerId === event.pointerId) {
			activePointerId = null;
		}
	};

	const buttonListeners: Array<{
		readonly button: HTMLButtonElement;
		readonly handler: () => void;
	}> = [];

	for (const button of dpadButtons) {
		const handler = (): void => {
			if (!canAcceptMove()) return;
			const dir = button.dataset.dir;
			if (dir === undefined || !isMoveDirectionName(dir)) return;
			dispatchDirection(dir);
		};
		button.addEventListener('click', handler);
		buttonListeners.push({ button, handler });
	}

	window.addEventListener('keydown', onKeyDown);
	swipeSurface.addEventListener('pointerdown', onPointerDown);
	swipeSurface.addEventListener('pointerup', onPointerUp);
	swipeSurface.addEventListener('pointercancel', onPointerCancel);

	return (): void => {
		window.removeEventListener('keydown', onKeyDown);
		swipeSurface.removeEventListener('pointerdown', onPointerDown);
		swipeSurface.removeEventListener('pointerup', onPointerUp);
		swipeSurface.removeEventListener('pointercancel', onPointerCancel);
		for (const entry of buttonListeners) {
			entry.button.removeEventListener('click', entry.handler);
		}
	};
}
