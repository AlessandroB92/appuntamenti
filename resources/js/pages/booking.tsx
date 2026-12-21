import '../../css/booking.css';
import {
    bookingTheme,
    defaultColor,
    standardQuestions,
    type BookingPage,
} from '@/lib/booking-page';
import {
    Phone,
    Mail,
    MessagesSquare,
    PanelsTopLeft,
    Layers,
    CalendarCheck2,
    CircleHelp,
    Plus,
} from 'lucide-react';
import { Head, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    CalendarCheck,
    CalendarDays,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock3,
    MapPin,
    UserRound,
    UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Item = { id: number; name: string };
type Site = Item & { address: string | null };
type Service = Item & {
    description?: string | null;
    minutes: number;
    location: Site;
    operators: Item[];
    next: { day: string; time: string } | null;
};
type Week = Record<string, Record<string, string>>;
type Props = {
    page?: BookingPage;
    company: {
        name: string;
        slug: string;
        email: string | null;
        phone: string | null;
    };
    services: Service[];
    hours: string[];
    today: string;
    confirmation?: {
        day: string;
        start: string;
        end: string;
        location: Site;
        service: string;
        operator: string;
    };
};

const steps = ['Servizio', 'Operatore', 'Data e ora', 'Contatti'];
const fields = [
    ['first', 'Nome', 'text', 'given-name', 74],
    ['last', 'Cognome', 'text', 'family-name', 75],
    ['email', 'Email', 'email', 'email', 255],
    ['phone', 'Telefono', 'tel', 'tel', 40],
] as const;
const date = (value: string) => new Date(value + 'T12:00:00Z');
const format = (
    day: string,
    options: Intl.DateTimeFormatOptions = { dateStyle: 'full' },
) => date(day).toLocaleDateString('it-IT', { ...options, timeZone: 'UTC' });
function shift(day: string, n: number) {
    const d = date(day);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}
const choice = (active: boolean) => 'bk-option' + (active ? ' selected' : '');

function BookingBackdrop() {
    return (
        <svg
            className="bk-backdrop"
            viewBox="0 0 1600 650"
            preserveAspectRatio="none"
            aria-hidden="true"
        >
            <use href="/booking-art.svg#backdrop" />
        </svg>
    );
}

function Landscape() {
    return (
        <svg className="bk-art" viewBox="0 0 320 158" aria-hidden="true">
            <use href="/booking-art.svg#landscape" />
        </svg>
    );
}

export default function Booking({
    company,
    services,
    today,
    hours,
    confirmation,
    page = {},
}: Props) {
    const branded = page.color && page.color !== defaultColor;
    const weekday = (date(today).getUTCDay() + 6) % 7;
    const shortDay = (d: string) =>
        d === today
            ? 'Oggi'
            : d === shift(today, 1)
              ? 'Domani'
              : format(d, { weekday: 'short', day: 'numeric', month: 'short' });
    const path = '/prenota/' + company.slug;
    const sites = [
        ...new Map(
            services.map((s) => [s.location.id, s.location] as const),
        ).values(),
    ];
    const [site, setSite] = useState(sites.length === 1 ? sites[0].id : 0);
    const [step, setStep] = useState(0);
    const [from, setFrom] = useState(today);
    const [week, setWeek] = useState<Week | null>(null);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const form = useForm({
        service_id: 0,
        location_id: 0,
        minutes: 0,
        operator_id: null as number | null,
        day: '',
        starts: '',
        first: '',
        last: '',
        email: '',
        phone: '',
    });
    const { day, starts, operator_id, service_id } = form.data;
    const service = services.find((s) => s.id === service_id);
    const location = sites.find((s) => s.id === site);
    const operator = service?.operators.find((o) => o.id === operator_id);
    const end = week?.[day]?.[starts];
    const onlyOne = service?.operators.length === 1;
    const ready = step === 0 ? !!service : step === 2 ? !!end : true;

    useEffect(() => {
        if (step !== 2 || !service_id) return;
        const controller = new AbortController();
        const params = new URLSearchParams({
            day: from,
            service_id: String(service_id),
        });
        if (operator_id) params.set('operator_id', String(operator_id));
        setFailed(false);
        setWeek(null);
        fetch(path + '/orari?' + params, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        })
            .then((r) => {
                if (!r.ok) throw new Error();
                return r.json();
            })
            .then((result: Week) => {
                if (controller.signal.aborted) return;
                setWeek(result);
                form.setData((current) => {
                    const open = Object.keys(result).filter(
                        (d) => Object.keys(result[d]).length,
                    );
                    const selected = open.includes(current.day)
                        ? current.day
                        : (open[0] ?? '');
                    return {
                        ...current,
                        day: selected,
                        starts:
                            result[selected]?.[current.starts] &&
                            selected === current.day
                                ? current.starts
                                : '',
                    };
                });
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [step, service_id, operator_id, from, retry, path]);

    function chooseService(s?: Service) {
        form.clearErrors();
        form.setData((current) => ({
            ...current,
            service_id: s?.id ?? 0,
            location_id: s?.location.id ?? 0,
            minutes: s?.minutes ?? 0,
            operator_id: s?.operators.length === 1 ? s.operators[0].id : null,
            day: '',
            starts: '',
        }));
        setWeek(null);
        setFrom(today);
    }
    function changeWeek(n: number) {
        form.clearErrors();
        setFrom(shift(from, n));
        setWeek(null);
        form.setData((current) => ({ ...current, day: '', starts: '' }));
    }
    function go(next: number) {
        setStep(next);
        window.scrollTo({ top: 0 });
    }

    return (
        <main
            className={branded ? 'bk bk-custom' : 'bk'}
            style={bookingTheme(page.color)}
        >
            <Head title={'Prenota · ' + company.name} />
            <header className="bk-top">
                <div className="bk-bar">
                    <div className="bk-identity">
                        {page.logo ? (
                            <img src={page.logo} alt="" />
                        ) : (
                            <span aria-hidden="true">
                                {company.name.trim().charAt(0).toUpperCase()}
                            </span>
                        )}
                        {company.name}
                    </div>
                    <nav aria-label="Contatti e aiuto">
                        {company.phone && (
                            <a
                                href={'tel:' + company.phone}
                                aria-label={'Chiama ' + company.phone}
                            >
                                <Phone size={16} />
                                <span>{company.phone}</span>
                            </a>
                        )}
                        {company.email && (
                            <a
                                href={'mailto:' + company.email}
                                aria-label={'Scrivi a ' + company.email}
                            >
                                <Mail size={17} />
                                <span>{company.email}</span>
                            </a>
                        )}
                        <a
                            className="bk-help"
                            href="#aiuto"
                            aria-label="Domande frequenti"
                        >
                            <CircleHelp size={17} />
                            <span>Aiuto</span>
                        </a>
                    </nav>
                </div>
            </header>
            <div className="bk-stage">
                <BookingBackdrop />
                <div className="bk-wrap">
                    {confirmation ? (
                        <section className="bk-success">
                            <strong>{company.name}</strong>
                            <CalendarCheck className="mx-auto mb-4 size-12 text-primary" />
                            <h2 className="text-2xl font-semibold">
                                Appuntamento confermato
                            </h2>
                            <p className="mt-5 font-medium capitalize">
                                {format(confirmation.day)}
                            </p>
                            <p className="my-2 text-3xl font-semibold text-primary">
                                {confirmation.start} – {confirmation.end}
                            </p>
                            <p>
                                {confirmation.service} con{' '}
                                {confirmation.operator}
                            </p>
                            <p className="mt-3 text-sm text-muted-foreground">
                                {confirmation.location.name}{' '}
                                {confirmation.location.address}
                            </p>
                            <p className="mx-auto mt-5 max-w-sm text-sm">
                                Nell’email di conferma trovi il link alla
                                prenotazione e le informazioni per spostarla o
                                annullarla.
                            </p>
                            <Button className="mt-6" variant="outline" asChild>
                                <a href={path}>Prenota un altro appuntamento</a>
                            </Button>
                        </section>
                    ) : !services.length ? (
                        <p className="bk-success">
                            {company.name} · Al momento non ci sono servizi
                            prenotabili online.
                        </p>
                    ) : (
                        <div className="bk-frame">
                            <aside>
                                <div className="bk-brand">
                                    <CalendarCheck2 size={26} /> Prenotazioni
                                    online
                                </div>
                                <h1>{company.name}</h1>
                                {step === 0 && page.description && (
                                    <p className="bk-description">
                                        {page.description}
                                    </p>
                                )}
                                {location && (
                                    <p>
                                        <MapPin />
                                        <span>
                                            {location.name}
                                            <small>{location.address}</small>
                                        </span>
                                    </p>
                                )}
                                {service && step > 0 && (
                                    <div className="bk-summary">
                                        <p>
                                            <Clock3 />
                                            {service.name} · {service.minutes}{' '}
                                            min
                                        </p>
                                        {(step > 1 || operator) && (
                                            <p>
                                                <UserRound />
                                                {operator?.name ??
                                                    'Primo disponibile'}
                                            </p>
                                        )}
                                        {day && end && (
                                            <p>
                                                <CalendarDays />
                                                <span>
                                                    {format(day)}
                                                    <small>
                                                        {starts} – {end}
                                                    </small>
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                )}
                                {step === 0 && hours?.some(Boolean) && (
                                    <details className="bk-hours">
                                        <summary>
                                            <Clock3 size={18} />
                                            <span>
                                                Orari di apertura
                                                <small>
                                                    Oggi ·{' '}
                                                    {hours[weekday] || 'Chiuso'}
                                                </small>
                                            </span>
                                            <ChevronRight size={17} />
                                        </summary>
                                        {hours.map((periods, i) => (
                                            <div
                                                key={i}
                                                className={
                                                    weekday === i
                                                        ? 'current'
                                                        : ''
                                                }
                                            >
                                                <span>
                                                    {
                                                        [
                                                            'Lun',
                                                            'Mar',
                                                            'Mer',
                                                            'Gio',
                                                            'Ven',
                                                            'Sab',
                                                            'Dom',
                                                        ][i]
                                                    }
                                                </span>
                                                <span>
                                                    {periods || 'Chiuso'}
                                                </span>
                                            </div>
                                        ))}
                                    </details>
                                )}
                                <Landscape />
                            </aside>
                            <section>
                                <ol>
                                    {steps.map((title, i) => (
                                        <li
                                            key={title}
                                            aria-current={
                                                i === step ? 'step' : undefined
                                            }
                                            className={i < step ? 'done' : ''}
                                        >
                                            <b>
                                                {i < step ? (
                                                    <Check size={15} />
                                                ) : (
                                                    i + 1
                                                )}
                                            </b>
                                            {title}
                                        </li>
                                    ))}
                                </ol>
                                <h2>
                                    {
                                        [
                                            'Scegli il servizio',
                                            'Con chi vuoi prenotare?',
                                            'Scegli data e ora',
                                            'Inserisci i tuoi dati',
                                        ][step]
                                    }
                                </h2>
                                <p className="bk-hint">
                                    {
                                        [
                                            'Puoi scegliere un altro orario nel calendario.',
                                            'Puoi scegliere un operatore o vedere tutti gli orari liberi.',
                                            'Seleziona un giorno per vedere gli orari disponibili.',
                                            'Controlla il riepilogo prima di confermare.',
                                        ][step]
                                    }
                                </p>
                                {step === 0 && (
                                    <div className="space-y-3">
                                        {sites.length > 1 && (
                                            <label className="block text-sm">
                                                Sede
                                                <select
                                                    className="mt-1 h-11 w-full rounded-lg border bg-background px-3"
                                                    value={site}
                                                    onChange={(e) => {
                                                        setSite(
                                                            Number(
                                                                e.target.value,
                                                            ),
                                                        );
                                                        chooseService();
                                                    }}
                                                >
                                                    <option value={0}>
                                                        Seleziona una sede
                                                    </option>
                                                    {sites.map((l) => (
                                                        <option
                                                            key={l.id}
                                                            value={l.id}
                                                        >
                                                            {l.name} ·{' '}
                                                            {l.address}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        {services
                                            .filter(
                                                (s) => s.location.id === site,
                                            )
                                            .map((s) => (
                                                <button
                                                    key={s.id}
                                                    aria-pressed={
                                                        s.id === service_id
                                                    }
                                                    className={choice(
                                                        s.id === service_id,
                                                    )}
                                                    onClick={() =>
                                                        chooseService(s)
                                                    }
                                                >
                                                    <span className="bk-icon">
                                                        {/consulen/i.test(
                                                            s.name,
                                                        ) ? (
                                                            <MessagesSquare />
                                                        ) : /progett/i.test(
                                                              s.name,
                                                          ) ? (
                                                            <PanelsTopLeft />
                                                        ) : (
                                                            <Layers />
                                                        )}
                                                    </span>
                                                    <span className="bk-service-name">
                                                        {s.name}
                                                        <small>
                                                            <Clock3 size={14} />
                                                            {s.minutes} min
                                                        </small>
                                                        {s.description && (
                                                            <span className="bk-service-info">
                                                                {s.description}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="bk-next">
                                                        {s.next ? (
                                                            <>
                                                                <small>
                                                                    Prima
                                                                    disponibilità
                                                                </small>
                                                                <strong>
                                                                    {shortDay(
                                                                        s.next
                                                                            .day,
                                                                    )}{' '}
                                                                    ·{' '}
                                                                    {
                                                                        s.next
                                                                            .time
                                                                    }
                                                                </strong>
                                                            </>
                                                        ) : (
                                                            'Nessun posto nei prossimi 7 giorni'
                                                        )}
                                                    </span>
                                                    <i>
                                                        {s.id ===
                                                            service_id && (
                                                            <Check size={14} />
                                                        )}
                                                    </i>
                                                </button>
                                            ))}
                                    </div>
                                )}
                                {step === 1 && service && (
                                    <div className="space-y-3">
                                        {[
                                            {
                                                id: null,
                                                name: 'Primo disponibile',
                                            },
                                            ...service.operators,
                                        ].map((op) => (
                                            <button
                                                key={op.id ?? 'any'}
                                                className={choice(
                                                    operator_id === op.id,
                                                )}
                                                aria-pressed={
                                                    operator_id === op.id
                                                }
                                                onClick={() => {
                                                    form.setData({
                                                        ...form.data,
                                                        operator_id: op.id,
                                                        day: '',
                                                        starts: '',
                                                    });
                                                    setWeek(null);
                                                }}
                                            >
                                                {op.id ? (
                                                    <UserRound />
                                                ) : (
                                                    <UsersRound />
                                                )}
                                                <span className="flex-1">
                                                    {op.name}
                                                    {!op.id && (
                                                        <small className="block text-muted-foreground">
                                                            Mostra gli orari di
                                                            tutti gli operatori
                                                        </small>
                                                    )}
                                                </span>
                                                {operator_id === op.id && (
                                                    <Check className="text-primary" />
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {step === 2 && (
                                    <>
                                        <div className="mb-3 flex items-center justify-between">
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                aria-label="Settimana precedente"
                                                disabled={from <= today}
                                                onClick={() => changeWeek(-7)}
                                            >
                                                <ChevronLeft />
                                            </Button>
                                            <span className="text-sm font-medium">
                                                {format(from, {
                                                    day: 'numeric',
                                                    month: 'short',
                                                })}{' '}
                                                –{' '}
                                                {format(shift(from, 6), {
                                                    day: 'numeric',
                                                    month: 'short',
                                                    year: 'numeric',
                                                })}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                aria-label="Settimana successiva"
                                                onClick={() => changeWeek(7)}
                                            >
                                                <ChevronRight />
                                            </Button>
                                        </div>
                                        {failed ? (
                                            <div role="alert">
                                                Non riesco a caricare gli orari.{' '}
                                                <Button
                                                    variant="outline"
                                                    onClick={() =>
                                                        setRetry((n) => n + 1)
                                                    }
                                                >
                                                    Riprova
                                                </Button>
                                            </div>
                                        ) : !week ? (
                                            <p role="status">
                                                Cerco gli orari liberi…
                                            </p>
                                        ) : (
                                            <>
                                                <div className="grid grid-cols-7 gap-1">
                                                    {Object.keys(week).map(
                                                        (d) => (
                                                            <button
                                                                key={d}
                                                                disabled={
                                                                    !Object.keys(
                                                                        week[d],
                                                                    ).length
                                                                }
                                                                aria-label={format(
                                                                    d,
                                                                )}
                                                                aria-pressed={
                                                                    day === d
                                                                }
                                                                className={
                                                                    'rounded-lg border py-3 text-xs disabled:opacity-35 ' +
                                                                    (day === d
                                                                        ? 'bg-teal-800 text-white'
                                                                        : 'enabled:hover:border-primary')
                                                                }
                                                                onClick={() => {
                                                                    form.clearErrors();
                                                                    form.setData(
                                                                        {
                                                                            ...form.data,
                                                                            day: d,
                                                                            starts: '',
                                                                        },
                                                                    );
                                                                }}
                                                            >
                                                                {format(d, {
                                                                    weekday:
                                                                        'short',
                                                                })}
                                                                <strong className="block text-base">
                                                                    {format(d, {
                                                                        day: 'numeric',
                                                                    })}
                                                                </strong>
                                                            </button>
                                                        ),
                                                    )}
                                                </div>
                                                {!day ? (
                                                    <p className="mt-5 text-sm">
                                                        Nessun orario libero.
                                                        Prova la settimana
                                                        successiva.
                                                    </p>
                                                ) : (
                                                    <>
                                                        <p className="bk-times-title">
                                                            Orari disponibili ·
                                                            ora italiana
                                                        </p>
                                                        <div className="bk-times">
                                                            {Object.keys(
                                                                week[day] ?? {},
                                                            ).map((t) => (
                                                                <Button
                                                                    key={t}
                                                                    variant={
                                                                        starts ===
                                                                        t
                                                                            ? 'default'
                                                                            : 'outline'
                                                                    }
                                                                    aria-pressed={
                                                                        starts ===
                                                                        t
                                                                    }
                                                                    onClick={() => {
                                                                        form.clearErrors();
                                                                        form.setData(
                                                                            'starts',
                                                                            t,
                                                                        );
                                                                    }}
                                                                >
                                                                    {t}
                                                                </Button>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}
                                {step === 3 && (
                                    <form
                                        id="contacts"
                                        className="grid gap-4 sm:grid-cols-2"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            if (form.processing) return;
                                            form.post(path, {
                                                onError: (errors) => {
                                                    if (
                                                        errors.starts ||
                                                        errors.day
                                                    ) {
                                                        form.setData(
                                                            'starts',
                                                            '',
                                                        );
                                                        setFrom(
                                                            today > from
                                                                ? today
                                                                : from,
                                                        );
                                                        setRetry((n) => n + 1);
                                                        go(2);
                                                    }
                                                },
                                                onSuccess: () => {
                                                    window.scrollTo({ top: 0 });
                                                },
                                            });
                                        }}
                                    >
                                        {fields.map(
                                            ([
                                                name,
                                                label,
                                                type,
                                                autoComplete,
                                                max,
                                            ]) => (
                                                <label
                                                    key={name}
                                                    className="text-sm font-medium"
                                                >
                                                    {label}
                                                    <Input
                                                        className="mt-1.5"
                                                        required
                                                        name={name}
                                                        type={type}
                                                        autoComplete={
                                                            autoComplete
                                                        }
                                                        maxLength={max}
                                                        value={form.data[name]}
                                                        onChange={(e) =>
                                                            form.setData(
                                                                name,
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                    {form.errors[name] && (
                                                        <span
                                                            role="alert"
                                                            className="text-destructive"
                                                        >
                                                            {form.errors[name]}
                                                        </span>
                                                    )}
                                                </label>
                                            ),
                                        )}
                                    </form>
                                )}
                                {(form.errors.starts ||
                                    form.errors.day ||
                                    form.errors.service_id) && (
                                    <p
                                        className="mt-4 text-sm text-destructive"
                                        role="alert"
                                    >
                                        {form.errors.starts ||
                                            form.errors.day ||
                                            form.errors.service_id}
                                        {form.errors.service_id && (
                                            <a
                                                className="ml-2 underline"
                                                href={path}
                                            >
                                                Ricarica
                                            </a>
                                        )}
                                    </p>
                                )}
                                <div className="bk-actions">
                                    {step === 0 && (
                                        <span className="bk-note">
                                            <CalendarCheck2 size={17} />
                                            Prenota senza registrarti
                                        </span>
                                    )}
                                    {step > 0 && (
                                        <Button
                                            variant="ghost"
                                            className="px-2"
                                            disabled={form.processing}
                                            onClick={() =>
                                                go(
                                                    step === 2 && onlyOne
                                                        ? 0
                                                        : step - 1,
                                                )
                                            }
                                        >
                                            <ArrowLeft />
                                            Indietro
                                        </Button>
                                    )}
                                    {step < 3 ? (
                                        <Button
                                            className="ml-auto"
                                            disabled={!ready}
                                            onClick={() =>
                                                go(
                                                    step === 0 && onlyOne
                                                        ? 2
                                                        : step + 1,
                                                )
                                            }
                                        >
                                            Continua <ArrowRight />
                                        </Button>
                                    ) : (
                                        <Button
                                            type="submit"
                                            form="contacts"
                                            disabled={form.processing || !end}
                                        >
                                            {form.processing
                                                ? 'Invio…'
                                                : 'Conferma prenotazione'}
                                        </Button>
                                    )}
                                </div>
                            </section>
                        </div>
                    )}
                </div>
            </div>
            <section
                id="aiuto"
                className="bk-faq"
                aria-labelledby="faq-title"
                tabIndex={-1}
            >
                <div>
                    <h2 id="faq-title">Domande frequenti</h2>
                    {(company.phone || company.email) && (
                        <p>
                            Hai un’altra domanda?{' '}
                            <a
                                href={
                                    company.phone
                                        ? 'tel:' + company.phone
                                        : 'mailto:' + company.email
                                }
                            >
                                Contattaci
                            </a>
                        </p>
                    )}
                </div>
                <div>
                    {(page.faq?.length ? page.faq : standardQuestions()).map(
                        ({ question, answer }, i) => (
                            <details key={i}>
                                <summary>
                                    {question}
                                    <Plus size={18} />
                                </summary>
                                <p>{answer}</p>
                            </details>
                        ),
                    )}
                </div>
            </section>
        </main>
    );
}
