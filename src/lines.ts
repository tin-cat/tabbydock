/** The lines between the parts of the shell, which resize them: with the pointer, and with the arrows when focused */
import { make } from './elements.ts';

export interface LineEvents {
	/** How big what the line sizes is now, and the least and the most it may be, in pixels along the line's way */
	measure(): { size: number; least: number; most: number };
	/** [isDone]: the last of a drag */
	onSize(size: number, isDone: boolean): void;
	/** Pressed twice: back to the usual size */
	onReset(): void;
}

export interface Line extends HTMLElement {
	/** Whether it resizes: beside something folded it is only the space between */
	setWorking(isWorking: boolean): void;
}

/** How far an arrow moves a line */
const STEP = 24;

/**
 * [direction]: `column` for a line that stands between left and right, `row` for one that lies between above and
 * below. [sign]: 1 when what it sizes comes before it, -1 when after.
 */
export function makeLine(direction: 'column' | 'row', sign: 1 | -1, label: string, events: LineEvents): Line {
	const isColumn = direction === 'column';
	const line = make('div', 'tabbydock-line tabbydock-line--' + direction, { 'aria-label': label, 'aria-orientation': isColumn ? 'vertical' : 'horizontal' });
	const at = (event: PointerEvent): number => isColumn ? event.clientX : event.clientY;

	function refresh(): void {
		const { size, least, most } = events.measure();
		const share = most > least ? (size - least) / (most - least) : 0;
		line.setAttribute('aria-valuemin', '0');
		line.setAttribute('aria-valuemax', '100');
		line.setAttribute('aria-valuenow', String(Math.round(Math.min(1, Math.max(0, share)) * 100)));
	}

	function setSize(size: number, isDone: boolean): void {
		const { least, most } = events.measure();
		events.onSize(Math.max(least, Math.min(size, most)), isDone);
		refresh();
	}

	line.addEventListener('pointerdown', event => {
		if (event.button !== 0)
			return;
		const [from, size] = [at(event), events.measure().size];
		const root = line.closest('.tabbydock')!;
		const drag = new AbortController();
		line.setPointerCapture(event.pointerId);
		root.classList.add('is-dragging', 'is-sizing-' + direction);
		let last = size;
		line.addEventListener('pointermove', move => {
			last = size + (at(move) - from) * sign;
			setSize(last, false);
		}, { signal: drag.signal });
		// Whatever ends it, the pointer lifted or taken away
		line.addEventListener('lostpointercapture', () => {
			drag.abort();
			root.classList.remove('is-dragging', 'is-sizing-' + direction);
			if (last !== size)
				setSize(last, true);
		}, { signal: drag.signal });
	});
	line.addEventListener('dblclick', () => events.onReset());
	line.addEventListener('focus', refresh);
	line.addEventListener('keydown', event => {
		const { size, least, most } = events.measure();
		const next = {
			[isColumn ? 'ArrowLeft' : 'ArrowUp']: size - STEP * sign,
			[isColumn ? 'ArrowRight' : 'ArrowDown']: size + STEP * sign,
			Home: least,
			End: most,
		}[event.key];
		if (next === undefined || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)
			return;
		event.preventDefault();
		setSize(next, true);
	});
	function setWorking(isWorking: boolean): void {
		line.classList.toggle('is-still', !isWorking);
		if (isWorking) {
			line.setAttribute('role', 'separator');
			line.tabIndex = 0;
		}
		else {
			line.removeAttribute('role');
			line.removeAttribute('tabindex');
		}
	}
	return Object.assign(line, { setWorking });
}
