/** Ruby on Rails, made new in the official Ruby image. Slow the first time: the gems are fetched */
export const port = 4406;
/** A person is known by a number here; a page's own before_action comes after the shell, as the recipe says */
export const expects = { hasName: false, forbiddenIsShell: true };
const container = 'tabbydock-test-rails';

const application = `class ApplicationController < ActionController::Base
  before_action :require_authentication

  private
    # As the authentication that Rails generates does: who it is, or the way to the sign-in page
    def require_authentication
      Current.user = Person.new(17) if session[:person]
      redirect_to "/login" unless Current.user
    end
end
`;
const current = `class Current < ActiveSupport::CurrentAttributes
  attribute :user
end

Person = Struct.new(:id)
`;
const pages = `class PagesController < OfficeController
  before_action(only: :payroll) { head :forbidden }

  def home
    render html: "<!doctype html><title>Home</title><h1>Home</h1>".html_safe
  end

  def orders
    render html: '<!doctype html><title>Orders</title><script src="/assets-tabbydock/tabbydock.page.global.js"></script><h1>Orders</h1>'.html_safe
  end

  def payroll
  end
end
`;
const test = `class TestController < ApplicationController
  skip_before_action :require_authentication

  def sign_in
    session[:person] = true
    render plain: "Signed in"
  end

  def plain
    render plain: "Sign in"
  end
end
`;
const routes = `Rails.application.routes.draw do
  get "test/sign-in", to: "test#sign_in"
  get "test/up", to: "test#plain"
  get "login", to: "test#plain"
  get "office", to: "pages#home"
  get "office/orders", to: "pages#orders"
  get "office/payroll", to: "pages#payroll"
end
`;

export function start({ folder, write, assets, blocks, port }) {
	const over = path => 'over/' + path;
	for (const path of ['app/controllers/concerns/answers_with_shell.rb', 'app/controllers/office_controller.rb', 'app/views/office/shell.html.erb'])
		write(over(path), blocks.get(path));
	write(over('app/controllers/application_controller.rb'), application);
	write(over('app/models/current.rb'), current);
	write(over('app/controllers/pages_controller.rb'), pages);
	write(over('app/controllers/test_controller.rb'), test);
	write(over('config/routes.rb'), routes);
	assets(over('public/assets-tabbydock'));
	const command = [
		'gem install rails -v 8.1.4.1 --no-document --silent',
		'rails new office --minimal --skip-git --skip-test --quiet',
		'cp -r over/. office/',
		'cd office',
		'exec bin/rails server -b 0.0.0.0 -p 8000',
	].join(' && ');
	return { command: 'docker', args: ['run', '--rm', '--name', container, '-p', `127.0.0.1:${port}:8000`, '-v', folder + ':/app', '-w', '/app', 'ruby:3.4', 'sh', '-c', command] };
}

export const stop = ({ run }) => run('docker', ['rm', '-f', container]).catch(() => {});
