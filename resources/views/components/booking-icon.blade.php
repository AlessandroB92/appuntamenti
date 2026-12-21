@props(['name', 'size' => 20])
<svg width="{{ $size }}" height="{{ $size }}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @switch($name)
        @case('phone')
            <path d="M5 3h3l2 5-2 2q2 4 6 6l2-2 5 2v3q0 2-2 2C11 21 3 13 3 5q0-2 2-2Z"/>
            @break
        @case('mail')
            <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>
            @break
        @case('help')
            <circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3h.01"/>
            @break
        @case('check')
            <circle cx="12" cy="12" r="9.5"/><path d="m8 12 3 3 5-6"/>
            @break
        @case('cancel')
            <circle cx="12" cy="12" r="9.5"/><path d="m9 9 6 6m0-6-6 6"/>
            @break
        @case('clock')
            <circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>
            @break
        @case('user')
            <circle cx="12" cy="7" r="4"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>
            @break
        @case('pin')
            <path d="M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12Z"/><circle cx="12" cy="10" r="2.7"/>
            @break
        @case('service')
            <path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>
            @break
        @case('calendar')
            <rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7.5 3v4m9-4v4M3 10h18m-14 4h1m4 0h1m-6 3.5h1"/>
            @break
        @case('prev') <path d="m15 6-6 6 6 6"/> @break
        @case('next') <path d="m9 6 6 6-6 6"/> @break
        @case('down') <path d="m6 9 6 6 6-6"/> @break
        @case('arrow') <path d="M4 12h16m-7-7 7 7-7 7"/> @break
        @case('plus') <path d="M4 12h16M12 4v16"/> @break
    @endswitch
</svg>
