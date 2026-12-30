/**
 * A tab dragged with the pointer. The tab itself holds the pointer until it is let go, so nothing under it, frames
 * included, hears of the drag, and there is always an end to it.
 */
import { make } from './elements.ts';
import type { TabTarget } from './desktops.ts';

/** Where a tab would land, and the part of the screen that shows it */
export interface Landing {
	target: TabTarget;
	box: { left: number; top: number; width: number; height: number };
	/** A place between two others, or at the edge of the shell, drawn as a line */
	isBetween: boolean;
}

export interface Dragging {
	/** Makes [handle] drag the tab [tab]. Gives a function that says whether the last press became a drag */
	attach(handle: HTMLElement, tab: string): () => boolean;
	/** Leaves the tab where it was; false when none is being dragged */
	cancel(): boolean;
}

/** How far the pointer goes before a press is a drag */
const THRESHOLD = 6;

export function createDragging(root: HTMLElement, events: {
	isAllowed(): boolean;
	titleOf(tab: string): string;
	landingAt(tab: string, x: number, y: number): Landing | null;
	onDrop(tab: string, target: TabTarget): void;
}): Dragging {
	let stop: (() => void) | null = null;

	function attach(handle: HTMLElement, tab: string): () => boolean {
		let wasDragged = false;
		handle.addEventListener('pointerdown', event => {
			wasDragged = false;
			if (event.button !== 0 || !events.isAllowed())
				return;
			const [startX, startY] = [event.clientX, event.clientY];
			const drag = new AbortController();
			const { signal } = drag;
			const zone = make('div', 'tabbydock-landing');
			const ghost = make('div', 'tabbydock-ghost', {}, [events.titleOf(tab)]);
			let landing: Landing | null = null;
			handle.setPointerCapture(event.pointerId);

			const end = (): void => {
				drag.abort();
				zone.remove();
				ghost.remove();
				root.classList.remove('is-dragging');
				stop = null;
			};
			handle.addEventListener('pointermove', move => {
				const { clientX: x, clientY: y } = move;
				if (!wasDragged) {
					if (Math.hypot(x - startX, y - startY) < THRESHOLD)
						return;
					wasDragged = true;
					root.classList.add('is-dragging');
					root.append(zone, ghost);
					stop = end;
				}
				const origin = root.getBoundingClientRect();
				// Under the pointer; over it at the end of the shell, where it would not be seen
				const isLow = y + 12 + ghost.offsetHeight > origin.bottom;
				ghost.style.transform = `translate(${x - origin.left + 12}px, ${y - origin.top + (isLow ? -12 - ghost.offsetHeight : 12)}px)`;
				landing = events.landingAt(tab, x, y);
				zone.hidden = landing === null;
				if (landing) {
					zone.classList.toggle('is-between', landing.isBetween);
					zone.style.left = landing.box.left - origin.left + 'px';
					zone.style.top = landing.box.top - origin.top + 'px';
					zone.style.width = landing.box.width + 'px';
					zone.style.height = landing.box.height + 'px';
				}
			}, { signal });
			handle.addEventListener('pointerup', () => {
				const target = landing?.target;
				end();
				if (target)
					events.onDrop(tab, target);
			}, { signal });
			// The pointer taken away, by a touch that became a scroll or by the system
			handle.addEventListener('lostpointercapture', end, { signal });
		});
		return () => wasDragged;
	}

	return {
		attach,
		cancel() {
			const isDragging = stop !== null;
			stop?.();
			return isDragging;
		},
	};
}
