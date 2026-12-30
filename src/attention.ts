/** What asks to be looked at: a tab, by itself or with how many things wait in it, and so whatever has that tab in it */
import { make } from './elements.ts';
import { fill, type Texts } from './texts.ts';

/** false for none, true for a mark alone, or how many things there are to see */
export type Attention = boolean | number;

/** The most that is written; past it, only that there are more */
const MOST = 99;

/** What is asked for by several together: how many things, when any says so, or that there is something */
export function sumAttention(all: readonly Attention[]): Attention {
	const count = all.reduce<number>((sum, each) => typeof each === 'number' ? sum + each : sum, 0);
	return count || all.some(Boolean);
}

export interface Mark {
	/** What is seen, and what a screen reader reads after the name of what is marked */
	elements: [HTMLElement, HTMLElement];
	set(attention: Attention): void;
}

export function createMark(texts: Texts): Mark {
	const seen = make('span', 'tabbydock-attention', { 'aria-hidden': 'true' });
	const said = make('span', 'tabbydock-hidden');
	let now: Attention = false;
	seen.hidden = true;
	return {
		elements: [seen, said],
		set(attention) {
			// Written only when it is another: a screen reader takes any writing for news
			if (attention === now)
				return;
			now = attention;
			seen.hidden = attention === false;
			seen.classList.toggle('is-count', typeof attention === 'number');
			seen.textContent = typeof attention !== 'number' ? '' : attention > MOST ? MOST + '+' : String(attention);
			said.textContent = attention === false ? '' : ' (' + (attention === true ? texts.attention : fill(texts.attentionCount, { count: String(attention) })) + ')';
		},
	};
}
