import assert from 'node:assert/strict';
import { it } from 'node:test';
import { SHORTCUTS } from '../../src/actions.ts';
import { comboKeys, matchesCombo, parseCombo, type KeyPress } from '../../src/keys.ts';

const press = (key: string, code: string, held: Partial<KeyPress> = {}): KeyPress => ({ key, code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...held });
const does = (written: string, event: KeyPress, isMac = false): boolean => matchesCombo(parseCombo(written, isMac), event);

it('Mod is Ctrl and Cmd, Own is Alt and Ctrl, and no key too many is held', () => {
	assert.ok(does('Mod+K', press('k', 'KeyK', { ctrlKey: true })));
	assert.ok(does('Mod+K', press('k', 'KeyK', { metaKey: true }), true));
	assert.ok(!does('Mod+K', press('k', 'KeyK', { ctrlKey: true }), true));
	assert.ok(!does('Mod+K', press('K', 'KeyK', { ctrlKey: true, shiftKey: true })));
	assert.ok(does('Own+W', press('w', 'KeyW', { altKey: true })));
	assert.ok(does('Own+W', press('w', 'KeyW', { ctrlKey: true }), true));
	// AltGr, which writes characters, is Ctrl and Alt for a browser
	assert.ok(!does('Own+W', press('w', 'KeyW', { altKey: true, ctrlKey: true })));
});

it('a letter is the one written on the key, and the one in its place on a keyboard of another script', () => {
	assert.ok(does('Mod+A', press('a', 'KeyQ', { ctrlKey: true })));
	assert.ok(!does('Mod+Q', press('a', 'KeyQ', { ctrlKey: true })));
	assert.ok(does('Mod+K', press('л', 'KeyK', { ctrlKey: true })));
});

it('a sign counts wherever a keyboard has it, with Shift or without', () => {
	assert.ok(does('Mod+/', press('/', 'Slash', { ctrlKey: true })));
	assert.ok(does('Mod+/', press('/', 'Digit7', { ctrlKey: true, shiftKey: true })));
});

it('no two of the usual shortcuts are the same, but for the two of which a window has one', () => {
	const written = Object.entries(SHORTCUTS).filter(([name]) => name !== 'bringBack').map(([, shortcut]) => shortcut);
	assert.equal(new Set(written).size, written.length);
	assert.deepEqual(comboKeys(parseCombo('Own+Shift+Comma', true), true), ['⌃', '⇧', ',']);
	assert.throws(() => parseCombo('Control+K', false));
});
