<!doctype html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Il tuo appuntamento · {{ $company->name }}</title>
</head>
<body style="margin:0;background:#f1f5f5;color:#193038;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:20px;border-top:7px solid {{ $color }};text-align:left">
<tr><td style="padding:26px 6% 14px">
    @if($logo)
        <img src="{{ $message->embedData($logo, 'logo.'.substr($logoMime, 6), $logoMime) }}" alt="" style="display:block;max-height:62px;max-width:170px;margin-bottom:12px">
    @endif
    <strong style="font-size:20px;color:{{ $ink }}">{{ $company->name }}</strong>
    <h1 style="font-size:25px;line-height:1.25;margin:24px 0 12px">
        {{ $title }}
    </h1>
    <p style="font-size:16px;line-height:1.55;margin:0">Ciao {{ $forOperator ? $appointment->operator->name : $appointment->customer }},<br>
        @if($forOperator)
            {{ match ($event) {
                'cancelled' => 'è stato annullato il tuo appuntamento con',
                'moved' => 'è cambiato l’orario del tuo appuntamento con',
                'updated' => 'sono stati aggiornati i dettagli del tuo appuntamento con',
                'reminder' => 'ti ricordiamo l’appuntamento di domani con',
                default => 'hai un nuovo appuntamento con',
            } }} <strong>{{ $appointment->customer }}</strong>.
        @elseif($appointment->cancelled_at)
            questo appuntamento è stato annullato.
        @elseif($event === 'reminder')
            ti ricordiamo il tuo appuntamento per <strong>{{ $appointment->service->name }}</strong>.
        @elseif($event === 'updated')
            abbiamo aggiornato la tua prenotazione. Qui trovi i dettagli aggiornati.
        @elseif($event === 'moved')
            abbiamo spostato il tuo appuntamento per <strong>{{ $appointment->service->name }}</strong>. Qui trovi la nuova data e il nuovo orario.
        @else
            abbiamo confermato la tua prenotazione per <strong>{{ $appointment->service->name }}</strong>.
        @endif
    </p>
</td></tr>
<tr><td style="padding:6px 6%">
    @if($previous)
        <p style="color:#51646a;margin:0 0 12px">Orario precedente<br><s>{{ $previous }}</s></p>
        <strong style="display:block;margin-bottom:6px;color:{{ $ink }}">Nuovo orario</strong>
    @endif
    <div style="background:#f3f6f7;border-radius:14px;padding:20px;border-left:4px solid {{ $color }}">
        <strong style="font-size:17px">{{ ucfirst($date) }}</strong>
        <div style="font-size:24px;font-weight:bold;margin:8px 0;color:{{ $ink }}">{{ $time }}</div>
        <span style="font-size:14px;color:#51646a">{{ $minutes }} minuti · Ora italiana</span>
    </div>
    @foreach(['Servizio' => $appointment->service->name, 'Operatore' => $appointment->operator->name, 'Sede' => $appointment->location->name] as $label => $value)
        <div style="border-bottom:1px solid #e6ebed;padding:14px 0;line-height:1.5">
            <div style="font-size:13px;color:#54676c">{{ $label }}</div>
            <strong>{{ $value }}</strong>
            @if($label === 'Sede' && $appointment->location->address)
                <br>{{ $appointment->location->address }}
            @endif
        </div>
    @endforeach
</td></tr>
<tr><td style="padding:18px 6% 28px;font-size:14px;line-height:1.6">
    @if(!$forOperator && !$appointment->cancelled_at)
        @if($canChange)
            <p style="margin-top:0">Puoi spostare o annullare online fino al <strong>{{ $deadline }}</strong> (ora italiana).</p>
        @else
            <p>Le modifiche online non sono più disponibili. Per assistenza contatta la sede.</p>
        @endif
        <a href="{{ $manageUrl }}" style="display:block;background:{{ $ink }};color:white;font-size:16px;font-weight:bold;text-align:center;padding:13px;border-radius:10px;text-decoration:none">{{ $canChange ? 'Gestisci prenotazione' : 'Vedi prenotazione' }}</a>
        <p style="color:#54676c">Il link è personale. Puoi consultare i dettagli aggiornati fino alla fine del giorno successivo alla data indicata.</p>
    @endif
    @if($googleUrl)
        <div style="border-top:1px solid #e6ebed;padding:18px 0">
            <strong style="font-size:16px">Vuoi aggiungerlo al calendario?</strong>
            <a href="{{ $googleUrl }}" style="display:block;margin:12px 0;padding:11px;border:1px solid {{ $ink }};border-radius:10px;text-align:center;text-decoration:none;color:{{ $ink }};font-weight:bold">Aggiungi a Google Calendar</a>
            Per Apple Calendar o Outlook, apri il file <strong>appuntamento.ics</strong> allegato.
            @if($event === 'moved')
                <p>Se avevi già salvato l’appuntamento, aggiorna il vecchio evento per evitare duplicati.</p>
            @endif
        </div>
    @else
        <p>Se avevi salvato l’appuntamento nel calendario, ricordati di rimuoverlo.</p>
    @endif
    @if($company->phone || $company->email)
        <strong>Contatti della sede</strong><br>
        @if($company->phone)<a style="color:{{ $ink }}" href="tel:{{ $company->phone }}">{{ $company->phone }}</a><br>@endif
        @if($company->email)<a style="color:{{ $ink }}" href="mailto:{{ $company->email }}">{{ $company->email }}</a>@endif
    @endif
</td></tr>
</table>
</td></tr></table>
</body>
</html>
