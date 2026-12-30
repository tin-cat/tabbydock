/** Django, in its official Python image */
export const port = 4403;
export const expects = { forbiddenIsShell: true };
const container = 'tabbydock-test-django';

const settings = `from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = "only-a-test"
DEBUG = False
ALLOWED_HOSTS = ["*"]
INSTALLED_APPS = ["django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions", "django.contrib.staticfiles", "office"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "office.urls"
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True}]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}
STATIC_URL = "static/"
LOGIN_URL = "/login/"

@@office/settings.py@@
`;
const urls = `from django.contrib.auth import get_user_model, login
from django.contrib.auth.decorators import login_required
from django.contrib.staticfiles.views import serve
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse
from django.urls import path, re_path


def sign_in(request):
    person, _ = get_user_model().objects.get_or_create(username="x</script><!--<script>")
    login(request, person)
    return HttpResponse("Signed in")


@login_required
def home(request):
    return HttpResponse("<!doctype html><title>Home</title><h1>Home</h1>")


@login_required
def orders(request):
    return HttpResponse('<!doctype html><title>Orders</title><script src="/static/tabbydock.page.global.js"></script><h1>Orders</h1>')


def payroll(request):
    raise PermissionDenied


urlpatterns = [
    path("test/sign-in", sign_in),
    path("test/up", lambda request: HttpResponse("up")),
    path("login/", lambda request: HttpResponse("Sign in")),
    path("office/", home, name="office_home"),
    path("office/orders", orders, name="office_orders"),
    path("office/payroll", payroll),
    re_path(r"^static/(?P<path>.*)$", serve, {"insecure": True}),
]
`;

export async function start({ folder, write, assets, run, port }) {
	write('manage.py', 'import os, sys\nos.environ.setdefault("DJANGO_SETTINGS_MODULE", "office.settings")\nfrom django.core.management import execute_from_command_line\nexecute_from_command_line(sys.argv)\n');
	write('office/__init__.py', '');
	write('office/settings.py', settings);
	write('office/urls.py', urls);
	write('office/middleware.py');
	write('office/templates/shell.html');
	assets('office/static');
	const command = 'pip install --quiet --root-user-action=ignore --disable-pip-version-check Django==6.1.* && python manage.py migrate --run-syncdb -v 0 && python manage.py runserver --noreload 0.0.0.0:8000';
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app', 'python:3.13-slim', 'sh', '-c', command] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
