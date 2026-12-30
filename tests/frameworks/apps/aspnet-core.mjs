/** ASP.NET Core, made new in the official .NET image */
export const port = 4407;
export const expects = {};
const container = 'tabbydock-test-aspnet';

const program = `using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
{
    options.LoginPath = "/login";
    // A refusal is a refusal, not the way to another page
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = 403;
        return Task.CompletedTask;
    };
});
builder.Services.AddAuthorization(options => options.AddPolicy("payroll", policy => policy.RequireClaim("payroll")));
var app = builder.Build();
app.UseStaticFiles();

@@Program.cs@@

const string Page = "<!doctype html><title>{0}</title><script src=\\"/assets/tabbydock.page.global.js\\"></script><h1>{0}</h1>";
app.MapGet("/test/sign-in", async (HttpContext context) =>
{
    var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "x</script><!--<script>")], CookieAuthenticationDefaults.AuthenticationScheme);
    await context.SignInAsync(new ClaimsPrincipal(identity));
    return "Signed in";
});
app.MapGet("/test/up", () => "up");
app.MapGet("/login", () => "Sign in");
app.MapGet("/office", () => Results.Content(string.Format(Page, "Home"), "text/html")).RequireAuthorization();
app.MapGet("/office/orders", () => Results.Content(string.Format(Page, "Orders"), "text/html")).RequireAuthorization();
app.MapGet("/office/payroll", () => "Payroll").RequireAuthorization("payroll");
app.Run();
`;

export function start({ folder, write, assets, blocks, port }) {
	write('over/AnswerWithShell.cs', blocks.get('AnswerWithShell.cs'));
	write('over/Program.cs', program);
	assets('over/wwwroot/assets');
	const command = 'dotnet new web -o office > /dev/null && cp -r over/. office/ && cd office && exec dotnet run --no-launch-profile --urls http://0.0.0.0:8000';
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app', '-e', 'DOTNET_CLI_TELEMETRY_OPTOUT=1', 'mcr.microsoft.com/dotnet/sdk:10.0', 'sh', '-c', command] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
