<p align="center"><img src="public/logo.svg" width="88" alt="Logo di Appuntamenti"></p>

# Appuntamenti

Gestionale multi-azienda per prenotare servizi online e organizzare il lavoro di operatori e sedi. Ogni azienda ha una pagina di prenotazione personalizzabile, un calendario condiviso e una chat interna.

## Come funziona

1. Il cliente sceglie sede, servizio, operatore e orario tra le disponibilità effettive.
2. Riceve una conferma con un link personale per spostare o annullare la prenotazione e può aggiungere l'evento a Google Calendar o importarlo tramite file ICS.
3. L'operatore consulta la propria agenda e registra l'esito degli appuntamenti. L'amministratore coordina il calendario aziendale, gli orari, le chiusure e le assenze.

Il super admin configura aziende, sedi, servizi e utenti. Può partecipare alla chat generale di ogni azienda. Le conversazioni private sono riservate ai colleghi coinvolti.

## Tecnologie

- **Laravel 13 e PHP 8.3+** per autenticazione, autorizzazioni, code e promemoria.
- **React, TypeScript, Inertia e Tailwind CSS** per il calendario e la dashboard.
- **PostgreSQL** per la persistenza e i vincoli contro le sovrapposizioni.
- **Laravel Reverb ed Echo** per messaggi, reazioni e conferme di lettura in tempo reale.

## Avvio locale

Servono PHP con il driver PDO PostgreSQL, Composer, Node.js 24.11+ della serie 24, npm e un database PostgreSQL vuoto. Non serve Docker.

Da PowerShell, nella cartella del progetto, esegui questi comandi solo alla prima installazione.

```powershell
Copy-Item .env.example .env
composer install
php artisan key:generate
```

In `.env` imposta `DB_CONNECTION=pgsql` e configura `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` e `DB_PASSWORD`. Per il server locale usa `127.0.0.1` e la porta `5432`. Inserisci solo credenziali locali e mantieni il file fuori da Git.

```powershell
php artisan migrate
php artisan app:create-super-admin
npm ci
composer run dev
```

Apri [localhost:8000](http://localhost:8000). Crea un'azienda, una sede, un servizio e un operatore. Configura gli orari di apertura e associa il servizio all'operatore per provare il modulo pubblico.

### Anagrafica, archivio e integrità del database

Il super admin può aggiornare i dati fiscali, i recapiti e la sede legale dalla panoramica aziendale. Partita IVA e codice fiscale sono univoci quando valorizzati. I campi fiscali sono facoltativi e la validazione è di formato, non di verifica anagrafica presso servizi esterni.

Nella sezione Utenti, il filtro **Utenti eliminati** permette di ripristinare gli account archiviati. La cancellazione è logica (soft delete): revoca le sessioni e conserva appuntamenti, associazioni e storico. Le email rimangono riservate agli account archiviati. Prima di archiviare un operatore è necessario spostare o annullare gli appuntamenti in programma. Il ruolo super admin è protetto e non è assegnabile da interfaccia.

In PostgreSQL le chiavi esterne composte verificano la coerenza tra aziende, sedi, servizi, operatori e riferimenti della chat, oltre ai vincoli temporali già presenti. Le nuove migrazioni sono incrementali: per aggiornare un database esistente è sufficiente eseguire `php artisan migrate`, dopo aver verificato ambiente e backup.

In ambiente locale o di test, `php artisan db:seed` crea un'azienda dimostrativa e due account senza credenziali predefinite. Il seeder è ripetibile e non crea super admin; usa il comando dedicato per il tuo account e il recupero password per gli account demo. Non viene eseguito automaticamente dalle migrazioni.

### Servizi opzionali

Le email di sviluppo vengono scritte nel log locale. Per provarle con Mailpit configura le opzioni SMTP indicate in `.env.example`. Usa dati fittizi per le dimostrazioni.

Per abilitare i WebSocket imposta `BROADCAST_CONNECTION=reverb` e valorizza `REVERB_APP_KEY` e `REVERB_APP_SECRET` con valori casuali distinti. Riavvia `composer run dev`. Con le impostazioni di esempio la chat usa l'aggiornamento periodico.

## Verifiche

```powershell
php artisan test
npm run types:check
npm run build
```

## Crediti

Le [Fluent Emoji di Microsoft](public/chat-emoji/LICENSE.txt) sono distribuite con licenza MIT.
