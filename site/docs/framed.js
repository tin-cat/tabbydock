/**
 * A page of the documentation has a title that says what it is to someone who finds it by itself. In a tab of the
 * documentation's shell its name alone is enough: the title is that, before the page's script tells the shell.
 */
if (window.parent !== window)
	document.title = document.currentScript.dataset.title;
