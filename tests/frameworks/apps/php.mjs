/** PHP alone, with its own server */
export const port = 4401;
export const expects = { orders: '/office/orders.php', payroll: '/office/payroll.php', missing: '/office/nothing.php' };

const signIn = `<?php
session_start();
$_SESSION['person'] = 'x</script><!--<script>';
echo 'Signed in';
`;
const payroll = `<?php
session_start();
if (!isset($_SESSION['person'])) {
    header('Location: /login.php');
    exit;
}
http_response_code(403);
echo 'Not for you';
`;
/** PHP's own server runs the nearest index.php for a file that is not there: a web server answers that it is not */
const router = `<?php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (str_starts_with($path, '/test/')) {
    require __DIR__.'/public/test-sign-in.php';
    return true;
}
if (!is_file(__DIR__.'/public'.$path)) {
    http_response_code(404);
    echo 'Not found';
    return true;
}
return false;
`;

export function start({ write, assets, port }) {
	write('tabbydock.php');
	write('public/office/orders.php');
	write('public/office/payroll.php', payroll);
	write('public/test-sign-in.php', signIn);
	write('public/login.php', '<?php echo "Sign in";');
	write('router.php', router);
	assets('public/assets');
	return { command: 'php', args: ['-S', 'localhost:' + port, '-t', 'public', 'router.php'] };
}
