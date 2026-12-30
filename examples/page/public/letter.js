/** What the marks in the HTML cannot say: commands made by a script, and work that a script changed */
const [to, text] = [document.querySelector('[name=to]'), document.querySelector('[name=text]')];
const status = document.querySelector('[role=status]');

/** The title of the page is the tab's: changed here, it changes there */
function draw() {
	document.title = to.value.trim() || 'No one yet';
	const words = text.value.trim().split(/\s+/).filter(Boolean).length;
	status.textContent = words === 1 ? 'One word' : words + ' words';
	// A letter with nothing in it asks to be looked at: its tab has a mark until something is written
	TabbydockPage.setAttention(words === 0);
}

document.addEventListener('input', draw);
// The fields are as they were only after the event
document.addEventListener('reset', () => queueMicrotask(draw));
document.querySelector('[data-sign]').addEventListener('click', () => {
	text.value = text.value.trimEnd() + '\n\nYours, from the other side of the bay';
	// A script's change is not one the form hears of: the page says so itself
	TabbydockPage.setUnsaved(true);
	draw();
});
draw();
