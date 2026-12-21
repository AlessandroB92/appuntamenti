<!doctype html>
<html lang="it">
<head>
    <link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Il tuo appuntamento · {{ $company->name }}</title>
    @fonts
    @include('booking.styles')
</head>
<body class="bk {{ $color !== '#087668' ? 'bk-custom' : '' }}" style="--brand:{{ $color }};--ink:{{ $ink }}">
<header class="bk-top">
    <div class="bk-bar">
        <div class="bk-identity">
            @if($logo)
                <img src="{{ $logo }}" alt="">
            @else
                <span aria-hidden="true">{{ mb_strtoupper(mb_substr(trim($company->name), 0, 1)) }}</span>
            @endif
            {{ $company->name }}
        </div>
        <nav aria-label="Contatti e aiuto">
            @if($company->phone)
                <a href="tel:{{ $company->phone }}" aria-label="Chiama {{ $company->phone }}">
                    <x-booking-icon name="phone" size="17"/><span>{{ $company->phone }}</span>
                </a>
            @endif
            @if($company->email)
                <a href="mailto:{{ $company->email }}" aria-label="Scrivi a {{ $company->email }}">
                    <x-booking-icon name="mail" size="17"/><span>{{ $company->email }}</span>
                </a>
            @endif
            <a class="bk-help" href="#aiuto" aria-label="Domande frequenti">
                <x-booking-icon name="help" size="17"/><span>Aiuto</span>
            </a>
        </nav>
    </div>
</header>
<main>
    <div class="bk-stage">
        <svg class="bk-backdrop" viewBox="0 0 1600 650" preserveAspectRatio="none" aria-hidden="true">
            <use href="/booking-art.svg#backdrop"/>
        </svg>
        <div class="bk-wrap">
            <div class="bk-frame">
                <aside aria-label="Riepilogo appuntamento">
                    <div class="current">
                        <div class="state">
                            @if($appointment->cancelled_at)
                                <x-booking-icon name="cancel" size="17"/> Annullato
                            @elseif($appointment->startTime()->isPast())
                                <x-booking-icon name="clock" size="17"/> Appuntamento passato
                            @else
                                <x-booking-icon name="check" size="17"/> Confermato
                            @endif
                        </div>
                        <div class="current-day">{{ ucfirst($date) }}</div>
                        <div class="current-time">{{ $time }}</div>
                        <div class="duration">{{ $minutes }} minuti · Ora italiana</div>
                    </div>
                    <dl class="facts">
                        <div>
                            <dt><x-booking-icon name="service"/>Servizio</dt>
                            <dd>{{ $appointment->service->name }}</dd>
                        </div>
                        <div>
                            <dt><x-booking-icon name="user"/>Operatore</dt>
                            <dd>{{ $appointment->operator->name }}</dd>
                        </div>
                        <div>
                            <dt><x-booking-icon name="pin"/>Sede</dt>
                            <dd>{{ $appointment->location->name }}
                                @if($appointment->location->address)
                                    <small>{{ $appointment->location->address }}</small>
                                @endif
                            </dd>
                        </div>
                    </dl>
                    <svg class="bk-art" viewBox="0 0 320 158" aria-hidden="true">
                        <use href="/booking-art.svg#landscape"/>
                    </svg>
                </aside>
                <section aria-labelledby="heading" @class(['readonly' => ! $canMove])>
                    @if($problem)
                        <p class="notice problem" role="alert">{{ $problem }}</p>
                    @elseif(session('booking_status_'.$appointment->id) && ! $appointment->cancelled_at)
                        <p class="notice" role="status">{{ session('booking_status_'.$appointment->id) }}</p>
                    @endif
                    @if($canMove)
                        <h1 id="heading">Sposta appuntamento</h1>
                        <p class="bk-hint">Ciao {{ $appointment->customer }}, il tuo posto resta riservato fino alla conferma del nuovo orario.</p>
                        @include('booking.actions')
                    @else
                        <div class="bk-icon">
                            <x-booking-icon :name="$appointment->cancelled_at ? 'cancel' : 'calendar'" size="26"/>
                        </div>
                        @if($appointment->cancelled_at)
                            <h1 id="heading">Appuntamento annullato</h1>
                            <p class="bk-hint" role="status">Ciao {{ $appointment->customer }}, abbiamo annullato il tuo appuntamento del {{ $date }}. Non devi fare altro.</p>
                            @if($company->is_active)
                                <a class="primary" href="{{ route('booking.show', ['company' => $company->slug]) }}">
                                    Prenota un altro appuntamento <x-booking-icon name="arrow" size="18"/>
                                </a>
                            @endif
                        @else
                            <h1 id="heading">Il tuo appuntamento</h1>
                            <p class="bk-hint">Ciao {{ $appointment->customer }},
                                @if($canChange)
                                    per spostare questo appuntamento contatta la sede. Puoi ancora annullarlo online.
                                @else
                                    le modifiche online non sono più disponibili. Per assistenza contatta la sede.
                                @endif
                            </p>
                            @if($company->phone)
                                <a class="primary" href="tel:{{ $company->phone }}"><x-booking-icon name="phone" size="18"/>Chiama la sede</a>
                            @elseif($company->email)
                                <a class="primary" href="mailto:{{ $company->email }}"><x-booking-icon name="mail" size="18"/>Scrivi alla sede</a>
                            @endif
                        @endif
                    @endif
                    @if($canChange)
                        <div class="manage-bottom">
                            <div class="deadline">
                                <x-booking-icon name="clock" size="17"/>
                                <span>Modifiche entro il <strong>{{ $deadline }}</strong></span>
                            </div>
                            <details class="cancel">
                                <summary><x-booking-icon name="cancel" size="17"/>Annulla appuntamento</summary>
                                <form method="post">
                                    @csrf
                                    <input type="hidden" name="action" value="cancel">
                                    <input type="hidden" name="revision" value="{{ $appointment->revision() }}">
                                    <p>L’orario tornerà disponibile per altri clienti. L’annullamento è definitivo.</p>
                                    <label>
                                        <input type="checkbox" name="confirmed" value="1" required>
                                        <span>Voglio annullare l’appuntamento del <strong>{{ $date }}</strong> alle <strong>{{ $appointment->startTime()->format('H:i') }}</strong>.</span>
                                    </label>
                                    <button type="submit" class="primary">Conferma annullamento</button>
                                </form>
                            </details>
                        </div>
                    @endif
                </section>
            </div>
        </div>
    </div>
    <section id="aiuto" class="bk-faq" aria-labelledby="faq-title" tabindex="-1">
        <div>
            <h2 id="faq-title">Domande frequenti</h2>
            @if($company->phone || $company->email)
                <p>Hai bisogno di aiuto? <a href="{{ $company->phone ? 'tel:'.$company->phone : 'mailto:'.$company->email }}">Contatta la sede</a></p>
            @endif
        </div>
        <div>
            @if($canMove)
                <details>
                    <summary>Posso cambiare anche servizio o operatore? <x-booking-icon name="plus" size="18"/></summary>
                    <p>Puoi cambiare data e ora. Servizio, durata, operatore e sede restano gli stessi. Per altre modifiche contatta la sede.</p>
                </details>
                <details>
                    <summary>Cosa succede se non trovo un altro orario? <x-booking-icon name="plus" size="18"/></summary>
                    <p>La prenotazione attuale resta valida. Usa le frecce per esplorare le altre settimane o scegli una data dal calendario.</p>
                </details>
            @endif
            @if($canChange)
                <details>
                    <summary>Riceverò una conferma via email? <x-booking-icon name="plus" size="18"/></summary>
                    <p>Ogni volta che confermi una modifica o un annullamento online, ricevi un’email all’indirizzo usato per la prenotazione.</p>
                </details>
            @else
                <details>
                    <summary>Come posso prenotare di nuovo? <x-booking-icon name="plus" size="18"/></summary>
                    <p>@if($company->is_active)<a href="{{ route('booking.show', ['company' => $company->slug]) }}">Apri la pagina di prenotazione</a> per scegliere il servizio e un orario disponibile.@else Contatta la sede per conoscere le prossime disponibilità.@endif</p>
                </details>
                <details>
                    <summary>Quanto dura questo link? <x-booking-icon name="plus" size="18"/></summary>
                    <p>Il link è personale e rimane valido fino alla fine del giorno successivo alla data indicata nell’email che lo contiene.</p>
                </details>
            @endif
        </div>
    </section>
</main>
</body>
</html>
