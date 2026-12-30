/** Spring Boot, as start.spring.io makes it, in the official Maven image. Slow: Maven fetches what it needs */
export const port = 4408;
export const expects = {};
const container = 'tabbydock-test-spring';
const source = 'src/main/java/com/example/office/';

const security = `package com.example.office;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain chain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(requests -> requests
            .requestMatchers("/test/**", "/login", "/assets/**").permitAll()
            .requestMatchers("/office/payroll").hasRole("PAYROLL")
            .anyRequest().authenticated());
        http.exceptionHandling(handling -> handling.authenticationEntryPoint(new LoginUrlAuthenticationEntryPoint("/login")));
@@${source}SecurityConfig.java@@
        return http.build();
    }
}
`;
const pages = `package com.example.office;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PagesController {

    private static final String PAGE = "<!doctype html><title>%1$s</title><script src=\\"/assets/tabbydock.page.global.js\\"></script><h1>%1$s</h1>";

    @GetMapping("/test/sign-in")
    public String signIn(HttpServletRequest request, HttpServletResponse response) {
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated("x</script><!--<script>", null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        new HttpSessionSecurityContextRepository().saveContext(context, request, response);
        return "Signed in";
    }

    @GetMapping({"/test/up", "/login"})
    public String plain() {
        return "Sign in";
    }

    @GetMapping(value = "/office", produces = "text/html")
    public String home() {
        return PAGE.formatted("Home");
    }

    @GetMapping(value = "/office/orders", produces = "text/html")
    public String orders() {
        return PAGE.formatted("Orders");
    }

    @GetMapping("/office/payroll")
    public String payroll() {
        return "Payroll";
    }
}
`;

export async function start({ folder, write, assets, run, blocks, port }) {
	const project = 'https://start.spring.io/starter.tgz?type=maven-project&language=java&javaVersion=21&groupId=com.example&artifactId=office&name=office&packageName=com.example.office&dependencies=web,security,thymeleaf';
	await run('sh', ['-c', `curl -sfL -m 60 '${project}' | tar -xz`], { cwd: folder });
	write(source + 'AnswerWithShell.java', blocks.get(source + 'AnswerWithShell.java'));
	write(source + 'ShellController.java', blocks.get(source + 'ShellController.java'));
	write('src/main/resources/templates/shell.html', blocks.get('src/main/resources/templates/shell.html'));
	write(source + 'SecurityConfig.java', security);
	write(source + 'PagesController.java', pages);
	assets('src/main/resources/static/assets');
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app', 'maven:3-eclipse-temurin-21', 'mvn', '-q', '-B', 'spring-boot:run', '-Dspring-boot.run.arguments=--server.port=8000'] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
