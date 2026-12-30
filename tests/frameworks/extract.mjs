/** The code of a recipe in docs/frameworks, by the file each piece says it is: what is tested is what is read */
import { readFileSync } from 'node:fs';

export function blocksOf(recipe) {
	const text = readFileSync(new URL(`../../docs/frameworks/${recipe}.md`, import.meta.url), 'utf8');
	const blocks = new Map();
	for (const [, path, code] of text.matchAll(/^\*\*`([^`]+)`\*\*\n\n```\w*\n([\s\S]*?)\n```$/gm))
		blocks.set(path, code + '\n');
	return blocks;
}

/** [template] with each `@@path@@` replaced by that piece of the recipe */
export function fill(template, blocks) {
	return template.replace(/^[ \t]*@@(.+?)@@$/gm, (_, path) => {
		if (!blocks.has(path))
			throw new Error('The recipe has no ' + path);
		return blocks.get(path).trimEnd();
	});
}
