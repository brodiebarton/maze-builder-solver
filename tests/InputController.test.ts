import { describe, expect, it } from 'vitest';
import {
	DIRECTION_DELTAS,
	isMoveDirectionName,
	keyToDirection,
	resolveSwipeDirection,
} from '../src/InputController';

describe('InputController pure helpers', () => {
	it('maps Arrow keys and lower/upper WASD to directions and ignores unrelated keys', () => {
		expect(keyToDirection('ArrowUp')).toBe('up');
		expect(keyToDirection('w')).toBe('up');
		expect(keyToDirection('W')).toBe('up');
		expect(keyToDirection('ArrowRight')).toBe('right');
		expect(keyToDirection('d')).toBe('right');
		expect(keyToDirection('D')).toBe('right');
		expect(keyToDirection('ArrowDown')).toBe('down');
		expect(keyToDirection('s')).toBe('down');
		expect(keyToDirection('S')).toBe('down');
		expect(keyToDirection('ArrowLeft')).toBe('left');
		expect(keyToDirection('a')).toBe('left');
		expect(keyToDirection('A')).toBe('left');

		expect(keyToDirection('Enter')).toBeNull();
		expect(keyToDirection(' ')).toBeNull();
		expect(keyToDirection('q')).toBeNull();
		expect(keyToDirection('toString')).toBeNull();
	});

	it('resolves swipe gestures across all 4 directions and rejects short or invalid deltas', () => {
		expect(resolveSwipeDirection(40, 5)).toBe('right');
		expect(resolveSwipeDirection(-40, 10)).toBe('left');
		expect(resolveSwipeDirection(8, 35)).toBe('down');
		expect(resolveSwipeDirection(-12, -35)).toBe('up');
		expect(resolveSwipeDirection(30, 30)).toBe('right');
		expect(resolveSwipeDirection(-30, 30)).toBe('left');

		expect(resolveSwipeDirection(10, 10)).toBeNull();
		expect(resolveSwipeDirection(23.9, 0, 24)).toBeNull();
		expect(resolveSwipeDirection(Number.NaN, 50)).toBeNull();
		expect(resolveSwipeDirection(50, Number.POSITIVE_INFINITY)).toBeNull();
	});

	it('validates direction names and exposes matching deltas', () => {
		expect(isMoveDirectionName('up')).toBe(true);
		expect(isMoveDirectionName('right')).toBe(true);
		expect(isMoveDirectionName('down')).toBe(true);
		expect(isMoveDirectionName('left')).toBe(true);
		expect(isMoveDirectionName('diagonal')).toBe(false);
		expect(isMoveDirectionName('__proto__')).toBe(false);

		expect(DIRECTION_DELTAS.up).toEqual([-1, 0]);
		expect(DIRECTION_DELTAS.right).toEqual([0, 1]);
		expect(DIRECTION_DELTAS.down).toEqual([1, 0]);
		expect(DIRECTION_DELTAS.left).toEqual([0, -1]);
	});
});
