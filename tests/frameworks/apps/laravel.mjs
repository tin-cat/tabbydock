/** Laravel, made with Composer in its official image and run by PHP's own server */
export const port = 4404;
/** A person is known by a number here, which needs no care to be written */
export const expects = { hasName: false };
const container = 'tabbydock-test-laravel';

const routes = `<?php

use App\\Models\\User;
use Illuminate\\Support\\Facades\\Auth;
use Illuminate\\Support\\Facades\\Gate;
use Illuminate\\Support\\Facades\\Route;

Gate::define('see-payroll', fn () => false);
Route::get('/test/up', fn () => 'up');
Route::get('/test/sign-in', function () {
    Auth::login(User::firstOrCreate(['email' => 'someone@example.com'], ['name' => 'Someone', 'password' => 'x']));

    return 'Signed in';
});
Route::get('/login', fn () => 'Sign in')->name('login');

@@routes/web.php@@
`;
const page = title => `<!doctype html><title>${title}</title><script src="/assets/tabbydock.page.global.js"></script><h1>${title}</h1>\n`;

export async function start({ folder, write, assets, run, blocks, port }) {
	const inside = (...command) => run('docker', ['run', '--rm', '-v', folder + ':/app', '-w', '/app', 'composer:2', ...command]);
	await inside('composer', 'create-project', '--quiet', '--no-interaction', '--prefer-dist', 'laravel/laravel:^13', 'office');
	const app = path => 'office/' + path;
	write(app('app/Http/Middleware/AnswerWithShell.php'), blocks.get('app/Http/Middleware/AnswerWithShell.php'));
	write(app('routes/web.php'), routes);
	write(app('resources/views/shell.blade.php'), blocks.get('resources/views/shell.blade.php'));
	for (const name of ['home', 'orders', 'payroll'])
		write(app(`resources/views/${name}.blade.php`), page(name[0].toUpperCase() + name.slice(1)));
	// The piece for bootstrap/app.php goes where the new application has its empty one
	const { readFileSync } = await import('node:fs');
	const bootstrap = readFileSync(folder + '/office/bootstrap/app.php', 'utf8');
	const empty = /->withMiddleware\(function \(Middleware \$middleware\): void \{\s*\/\/\s*\}\)/;
	if (!empty.test(bootstrap))
		throw new Error('bootstrap/app.php is not as expected');
	write(app('bootstrap/app.php'), bootstrap.replace(empty, () => blocks.get('bootstrap/app.php').trim()));
	assets(app('public/assets'));
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app/office', 'composer:2', 'php', 'artisan', 'serve', '--host=0.0.0.0', '--port=8000'] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
