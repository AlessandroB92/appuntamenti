@php
    $previous = max($minimumDay, $monday->subWeek()->toDateString());
    $next = $monday->addWeek()->toDateString();
    $range = $monday->isoFormat($monday->month === $sunday->month ? 'D' : 'D MMM').' – '.$sunday->isoFormat('D MMMM YYYY');
    $slots = $week[$selectedDay];
@endphp
<div class="scheduler">
    <form method="post" id="week-form">
        @csrf
        <input type="hidden" name="action" value="times">
        <input type="hidden" name="revision" value="{{ $appointment->revision() }}">
        <input type="hidden" name="change_week" value="1">
    </form>
    <div class="week-nav">
        <button form="week-form" name="day" value="{{ $previous }}" aria-label="Settimana precedente"
                @disabled($previous >= $monday->toDateString())>
            <x-booking-icon name="prev"/>
        </button>
        <form method="post" class="jump">
            @csrf
            <input type="hidden" name="action" value="times">
            <input type="hidden" name="revision" value="{{ $appointment->revision() }}">
            <button type="button" class="range" hidden aria-label="Scegli una data, {{ $range }}">
                <x-booking-icon name="calendar" size="18"/>{{ $range }}<x-booking-icon name="down" size="15"/>
            </button>
            <input type="date" name="day" aria-label="Scegli una data" min="{{ $minimumDay }}" max="9999-12-24" value="{{ $selectedDay }}" required>
            <button type="submit" class="jump-submit">Mostra orari</button>
        </form>
        <button form="week-form" name="day" value="{{ $next }}" aria-label="Settimana successiva" @disabled($next > '9999-12-24')>
            <x-booking-icon name="next"/>
        </button>
    </div>
    <form method="post" class="days" aria-label="Giorni della settimana">
        @csrf
        <input type="hidden" name="action" value="times">
        <input type="hidden" name="revision" value="{{ $appointment->revision() }}">
        @foreach($week as $day => $times)
            @php($dayDate = $monday->addDays($loop->index))
            <button name="day" value="{{ $day }}" aria-pressed="{{ $day === $selectedDay ? 'true' : 'false' }}"
                    aria-label="{{ $dayDate->isoFormat('dddd D MMMM YYYY') }}{{ ! $times ? ', nessun orario disponibile' : '' }}"
                    data-date="{{ $dayDate->isoFormat('ddd D MMM') }}" @disabled(! $times)>
                {{ $dayDate->isoFormat('ddd') }}<strong>{{ $dayDate->day }}</strong>
            </button>
        @endforeach
    </form>
    <form method="post" id="move" @if(! $slots) hidden @endif>
        @csrf
        <input type="hidden" name="action" value="move">
        <input type="hidden" name="revision" value="{{ $appointment->revision() }}">
        <input type="hidden" name="day" value="{{ $selectedDay }}">
        <div class="times-title">
            <h2 id="times-heading">Orari disponibili</h2>
            <span>Ora italiana</span>
        </div>
        <fieldset class="bk-times" aria-labelledby="times-heading">
            @foreach($slots as $start => $end)
                <label>
                    <input type="radio" name="starts" value="{{ $start }}" required aria-label="{{ $start }} – {{ $end }}">
                    <span>{{ $start }}</span>
                </label>
            @endforeach
        </fieldset>
        <div class="move-footer">
            <output aria-live="polite">
                <x-booking-icon name="calendar" size="18"/>
                <span id="selection">Scegli un orario</span>
            </output>
            <button type="submit" class="primary">Conferma spostamento <x-booking-icon name="arrow" size="18"/></button>
        </div>
    </form>
    <div class="full-day" role="status" @if($slots) hidden @endif>
        <x-booking-icon name="calendar" size="26"/>
        <strong>{{ array_filter($week) ? 'Nessun altro orario disponibile per questo giorno.' : 'Nessun orario disponibile questa settimana.' }}</strong>
        <span>Prova un’altra data. La prenotazione attuale resta confermata.</span>
    </div>
</div>
<script>
    (() => {
        const week = {{ Illuminate\Support\Js::from($week) }};
        const picker = document.querySelector('.jump input[type=date]');
        const range = document.querySelector('.range');
        const days = document.querySelector('.days');
        const move = document.getElementById('move');
        const grid = move.querySelector('fieldset');
        const selection = document.getElementById('selection');
        const confirm = move.querySelector('button');
        const empty = document.querySelector('.full-day');
        confirm.disabled = true;

        function selectDay(day) {
            const slots = week[day];
            picker.value = day;
            move.elements.day.value = day;
            days.querySelectorAll('button').forEach(button => {
                button.setAttribute('aria-pressed', String(button.value === day));
            });
            grid.replaceChildren();
            for (const [start, end] of Object.entries(slots)) {
                const label = document.createElement('label');
                const radio = document.createElement('input');
                const text = document.createElement('span');
                Object.assign(radio, { type: 'radio', name: 'starts', value: start, required: true });
                radio.setAttribute('aria-label', start + ' – ' + end);
                text.textContent = start;
                label.append(radio, text);
                grid.append(label);
            }
            grid.scrollTop = 0;
            move.hidden = !Object.keys(slots).length;
            empty.hidden = !move.hidden;
            confirm.disabled = true;
            selection.textContent = 'Scegli un orario';
        }

        days.addEventListener('submit', event => {
            if (!event.submitter) return;
            event.preventDefault();
            if (event.submitter.value !== move.elements.day.value) selectDay(event.submitter.value);
        });
        if (typeof picker.showPicker === 'function') {
            range.hidden = false;
            picker.tabIndex = -1;
            picker.form.classList.add('enhanced');
            range.addEventListener('click', () => {
                try { picker.showPicker(); }
                catch {
                    picker.form.classList.remove('enhanced');
                    picker.tabIndex = 0;
                    range.hidden = true;
                    picker.focus();
                }
            });
            picker.addEventListener('change', () => {
                if (!picker.value || !picker.validity.valid) {
                    picker.value = move.elements.day.value;
                    return;
                }
                if (picker.value === move.elements.day.value) return;
                if (week[picker.value]) selectDay(picker.value);
                else picker.form.requestSubmit();
            });
        }
        grid.addEventListener('change', event => {
            const day = days.querySelector('[aria-pressed=true]').dataset.date;
            selection.textContent = day + ' · ' + event.target.getAttribute('aria-label');
            confirm.disabled = false;
        });
    })();
</script>
