<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AccountInvitation extends Notification
{
    public function __construct(private string $token, private string $company) {}

    /**
     * @return list<string>
     */
    public function via(User $user): array
    {
        return ['mail'];
    }

    public function toMail(User $user): MailMessage
    {
        $minutes = config('auth.passwords.'.config('auth.defaults.passwords').'.expire');
        $role = $user->isOperator() ? 'operatore' : 'amministratore';

        return (new MailMessage)
            ->subject("Imposta la tua password per {$this->company}")
            ->greeting("Ciao {$user->name},")
            ->line("Hai ricevuto un invito come {$role} per gestire gli appuntamenti di {$this->company}.")
            ->line('Scegli una password per confermare il tuo indirizzo email e accedere al gestionale.')
            ->action('Imposta la tua password', route('password.reset', [
                'token' => $this->token, 'email' => $user->email,
            ]))
            ->line("Il link è personale, si può usare una sola volta e scade dopo {$minutes} minuti.")
            ->line('Se è scaduto, richiedi un nuovo link dalla pagina di accesso tramite il recupero password.')
            ->line('Se non riconosci questo invito, ignora il messaggio.')
            ->salutation($this->company);
    }
}
