/** What is found when something is typed in the palette. Capitals and accents make no difference */

export interface Match {
	/** The higher the better */
	score: number;
	/** The parts of the title that were typed, from and to, in order */
	ranges: [number, number][];
}

/** One plain character for each of the text's, so that a place in one is the same place in the other */
function plain(text: string): string {
	return Array.from({ length: text.length }, (_, index) => text[index]!.normalize('NFD')[0]!.toLowerCase()[0]!).join('');
}

/** How [query] is found in a title and in the words that go with it: every word of it must be in one or the other */
export function match(query: string, title: string, words = ''): Match | null {
	const [name, rest] = [plain(title), plain(words)];
	const ranges: [number, number][] = [];
	let score = 0;
	for (const word of plain(query).split(/\s+/).filter(Boolean)) {
		const starts = [...name.matchAll(/[\p{L}\p{N}]+/gu)].map(each => each.index).filter(index => name.startsWith(word, index));
		const index = starts[0] ?? name.indexOf(word);
		if (index >= 0) {
			ranges.push([index, index + word.length]);
			score += index === 0 ? 4 : starts.length ? 3 : 2;
		}
		else if (rest.includes(word))
			score += 1;
		else
			return null;
	}
	return { score, ranges: ranges.sort((one, other) => one[0] - other[0]) };
}
