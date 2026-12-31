/** Symfony, made with Composer in its official image and run by PHP's own server */
import assert from 'node:assert/strict';

export const port = 4405;
export const expects = {};
const container = 'tabbydock-test-symfony';

const security = `security:
    providers:
        people:
            memory:
                users:
                    'x</script><!--<script>': { roles: ['ROLE_USER'] }
    firewalls:
        main:
            provider: people
            custom_authenticators: [App\\Security\\TestAuthenticator]
            entry_point: App\\Security\\TestAuthenticator
    access_control:
        - { path: ^/office, roles: ROLE_USER }
`;
const authenticator = `<?php

namespace App\\Security;

use Symfony\\Component\\HttpFoundation\\RedirectResponse;
use Symfony\\Component\\HttpFoundation\\Request;
use Symfony\\Component\\HttpFoundation\\Response;
use Symfony\\Component\\Security\\Core\\Authentication\\Token\\TokenInterface;
use Symfony\\Component\\Security\\Core\\Exception\\AuthenticationException;
use Symfony\\Component\\Security\\Http\\Authenticator\\AbstractAuthenticator;
use Symfony\\Component\\Security\\Http\\Authenticator\\Passport\\Badge\\UserBadge;
use Symfony\\Component\\Security\\Http\\Authenticator\\Passport\\Passport;
use Symfony\\Component\\Security\\Http\\Authenticator\\Passport\\SelfValidatingPassport;
use Symfony\\Component\\Security\\Http\\EntryPoint\\AuthenticationEntryPointInterface;

/** Whoever asks for /test/sign-in is signed in: a test has no password */
final class TestAuthenticator extends AbstractAuthenticator implements AuthenticationEntryPointInterface
{
    public function supports(Request $request): ?bool
    {
        return $request->getPathInfo() === '/test/sign-in';
    }

    public function authenticate(Request $request): Passport
    {
        return new SelfValidatingPassport(new UserBadge('x</script><!--<script>'));
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token, string $firewallName): ?Response
    {
        return null;
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): ?Response
    {
        return new Response('No', 403);
    }

    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        return new RedirectResponse('/login');
    }
}
`;
const controller = `<?php

namespace App\\Controller;

use App\\Shell\\ShellOptions;
use Symfony\\Component\\HttpFoundation\\JsonResponse;
use Symfony\\Component\\HttpFoundation\\Response;
use Symfony\\Component\\Routing\\Attribute\\Route;
use Symfony\\Component\\Security\\Http\\Attribute\\IsGranted;

final class OfficeController
{
    #[Route('/test/sign-in')]
    #[Route('/test/up')]
    #[Route('/login')]
    public function plain(): Response
    {
        return new Response('Signed in');
    }

    #[Route('/office', name: 'office_home')]
    public function home(): Response
    {
        return new Response('<!doctype html><title>Home</title><h1>Home</h1>');
    }

    #[Route('/office/orders', name: 'office_orders')]
    public function orders(): Response
    {
        return new Response('<!doctype html><title>Orders</title><script src="/assets/tabbydock.page.global.js"></script><h1>Orders</h1>');
    }

    #[Route('/office/payroll', name: 'office_payroll')]
    #[IsGranted('ROLE_PAYROLL')]
    public function payroll(): Response
    {
        return new Response('Payroll');
    }

    #[Route('/office/shell.json', name: 'office_shell_options')]
    public function shellOptions(ShellOptions $options): JsonResponse
    {
        return new JsonResponse($options->changeable());
    }

    #[Route('/office/test/all')]
    public function all(ShellOptions $options): JsonResponse
    {
        return new JsonResponse($options->all());
    }
}
`;

export async function start({ folder, write, assets, run, blocks, port }) {
	const inside = (...command) => run('docker', ['run', '--rm', '-v', folder + ':/app', '-w', '/app', '-e', 'APP_ENV=prod', 'composer:2', 'sh', '-c', command.join(' && ')]);
	await inside('composer create-project --quiet --no-interaction symfony/skeleton:^8.2 office', 'cd office', 'composer require --quiet --no-interaction symfony/security-bundle symfony/twig-bundle symfony/translation');
	const app = path => 'office/' + path;
	write(app('src/EventListener/TabbydockListener.php'), blocks.get('src/EventListener/TabbydockListener.php'));
	write(app('templates/shell.html.twig'), blocks.get('templates/shell.html.twig'));
	write(app('src/Shell/ShellOptions.php'), blocks.get('src/Shell/ShellOptions.php'));
	write(app('config/packages/security.yaml'), security);
	write(app('src/Security/TestAuthenticator.php'), authenticator);
	write(app('src/Controller/OfficeController.php'), controller);
	assets(app('public/assets'));
	// Composer built a cache before these files were there, and one made from it would not know the new controller:
	// it is made from nothing
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app/office', '-e', 'APP_ENV=prod', '-e', 'APP_SECRET=only-a-test', 'composer:2', 'sh', '-c', 'rm -rf var/cache && php -S 0.0.0.0:8000 -t public'] };
}

/** The options that are asked for again, as the recipe works them out: what can change, its version, and the whole */
export async function also(base) {
	const signed = await fetch(base + '/test/sign-in', { redirect: 'manual' });
	const headers = { Cookie: signed.headers.getSetCookie().map(each => each.split(';')[0]).join('; ') };
	const changeable = await (await fetch(base + '/office/shell.json', { headers })).json();
	const all = await (await fetch(base + '/office/test/all', { headers })).json();
	assert.match(changeable.version, /^[0-9a-f]{12}$/);
	assert.deepEqual(changeable, {
		name: 'Office', menu: [{ items: [{ title: 'Home', address: '/office' }, { title: 'Orders', address: '/office/orders' }] }], texts: { search: 'Search' }, pagesVersion: 'en', version: changeable.version,
	});
	assert.deepEqual(all, { ...changeable, home: '/office', scope: '/office', storage: 'x</script><!--<script>', refresh: '/office/shell.json' });
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
