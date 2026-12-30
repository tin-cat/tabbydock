/** Symfony, made with Composer in its official image and run by PHP's own server */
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

    #[Route('/office/payroll')]
    #[IsGranted('ROLE_PAYROLL')]
    public function payroll(): Response
    {
        return new Response('Payroll');
    }
}
`;

export async function start({ folder, write, assets, run, blocks, port }) {
	const inside = (...command) => run('docker', ['run', '--rm', '-v', folder + ':/app', '-w', '/app', '-e', 'APP_ENV=prod', 'composer:2', 'sh', '-c', command.join(' && ')]);
	await inside('composer create-project --quiet --no-interaction symfony/skeleton:^8.2 office', 'cd office', 'composer require --quiet --no-interaction symfony/security-bundle symfony/twig-bundle');
	const app = path => 'office/' + path;
	write(app('src/EventListener/TabbydockListener.php'), blocks.get('src/EventListener/TabbydockListener.php'));
	write(app('templates/shell.html.twig'), blocks.get('templates/shell.html.twig'));
	write(app('config/packages/security.yaml'), security);
	write(app('src/Security/TestAuthenticator.php'), authenticator);
	write(app('src/Controller/OfficeController.php'), controller);
	assets(app('public/assets'));
	// Composer built a cache before these files were there, and one made from it would not know the new controller:
	// it is made from nothing
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app/office', '-e', 'APP_ENV=prod', '-e', 'APP_SECRET=only-a-test', 'composer:2', 'sh', '-c', 'rm -rf var/cache && php -S 0.0.0.0:8000 -t public'] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
