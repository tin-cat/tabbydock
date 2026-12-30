/** The files of the demo, each with where it comes from in the repository. Every other address under /demo/ is the worker's to answer */
import { FILES } from '../../examples/showcase/routes.mjs';

export const DEMO_FILES = {
	...Object.fromEntries(FILES.map(name => [name, 'examples/showcase/public/' + name])),
	...Object.fromEntries(['tabbydock.js', 'tabbydock.css', 'tabbydock.tabler.css', 'tabbydock.page.global.js'].map(name => ['tabbydock/' + name, 'dist/' + name])),
};
