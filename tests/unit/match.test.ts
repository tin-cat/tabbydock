import assert from 'node:assert/strict';
import { it } from 'node:test';
import { match } from '../../src/match.ts';

it('finds every word typed, in the title or in what goes with it, whatever its accents and capitals', () => {
	assert.deepEqual(match('inv caf', 'Café inventory')?.ranges, [[0, 3], [5, 8]]);
	assert.ok(match('orders paid', 'Orders', 'invoices paid'));
	assert.equal(match('orders zebra', 'Orders'), null);
	assert.deepEqual(match('', 'Anything'), { score: 0, ranges: [] });
});

it('puts the beginning of a title before that of a word, and that before the middle of one', () => {
	const score = (title: string): number => match('or', title)!.score;
	assert.ok(score('Orders') > score('New order'));
	assert.ok(score('New order') > score('Color'));
	assert.ok(score('Color') > match('or', 'Paint', 'color')!.score);
});
