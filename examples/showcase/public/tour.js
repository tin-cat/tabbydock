/** The tour remembers which of its steps were tried */
const KEY = 'garden:tour';
const done = new Set((localStorage.getItem(KEY) ?? '').split(' ').filter(Boolean));
const mark = () => document.querySelectorAll('[data-step]').forEach(step => step.classList.toggle('is-done', done.has(step.dataset.step)));

document.addEventListener('click', event => {
	const step = event.target.closest('[data-do]')?.dataset.do;
	if (!step)
		return;
	done.add(step);
	localStorage.setItem(KEY, [...done].join(' '));
	mark();
});
mark();
