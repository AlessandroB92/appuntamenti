<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Foundation\DevCommands;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::command('appointments:remind')->everyMinute();

if (app()->environment('local')) {
    if (config('broadcasting.default') === 'reverb') {
        DevCommands::register('php artisan reverb:start', 'chat');
    }
    DevCommands::register('php artisan schedule:work', 'scheduler');
}

if (app()->environment('local') && ($mailpit = config('mail.mailpit_binary'))) {
    $ui = (int) config('mail.mailpit_ui_port');
    $smtp = (int) config('mail.mailers.smtp.port');
    DevCommands::register("$mailpit --listen 127.0.0.1:$ui --smtp 127.0.0.1:$smtp", 'mailpit');
}

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');
