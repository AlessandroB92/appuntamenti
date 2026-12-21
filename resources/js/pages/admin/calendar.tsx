import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Mail,
    ExternalLink,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CompanyWorkspaceLayout } from '@/components/company-workspace-layout';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ConfirmAction } from '@/components/confirm-action';
import { CopyBookingLink } from '@/components/copy-booking-link';
import { toast } from 'sonner';
import { dashboard } from '@/routes';
import {
    AppointmentOutcome,
    outcomes,
    type Outcome,
} from '@/components/appointment-outcome';

type Item = { id: number; name: string };
type Service = Item & { location_id: number; duration_minutes: number };
type Operator = Item & { services: { id: number }[] };
type View = 'day' | 'week' | 'month';
type Booking = {
    outcome: Outcome;
    notify_customer: boolean;
    id: number;
    day: string;
    starts: string;
    ends: string;
    customer: string;
    phone: string | null;
    email: string | null;
    service_id: number;
    operator_id: number;
    location_id: number;
};
type Day = {
    date: string;
    hours: { start: string; end: string }[];
    blocks: {
        operator_id: number | null;
        starts: string | null;
        ends: string | null;
        reason: string;
    }[];
};
type Props = {
    bookingPath: string | null;
    company: Item;
    companies: Item[];
    personal: boolean;
    isSuperAdmin: boolean;
    services: Service[];
    locations: Item[];
    operators: Operator[];
    events: Booking[];
    days: Day[];
    date: string;
    today: string;
    view: View;
};
type Draft = {
    day: string;
    booking?: Booking;
    service: string;
    operator: string;
    location: string;
};
const views = { day: 'Giorno', week: 'Settimana', month: 'Mese' };
const selectStyle =
    'h-10 min-w-0 w-full rounded-lg border bg-background px-2 text-sm';
const parse = (day: string) => new Date(day + 'T12:00:00Z');
const label = (day: string, options: Intl.DateTimeFormatOptions) =>
    parse(day).toLocaleDateString('it-IT', { ...options, timeZone: 'UTC' });
const enabled = (op: Operator, id: number) =>
    op.services.some((s) => s.id === id);
const base = (company: Item) => '/admin/companies/' + company.id + '/calendar';

function Editor({
    data,
    draft,
    close,
    saved,
}: {
    data: Props;
    draft: Draft;
    close: () => void;
    saved: (service: Service, operator: string) => void;
}) {
    const { company, operators, locations, services, today, view, personal } =
        data;
    const event = draft.booking;
    const url = base(company);
    const started =
        event &&
        event.day + ' ' + event.starts.slice(0, 5) <=
            today +
                ' ' +
                new Date().toLocaleTimeString('it-IT', {
                    timeZone: 'Europe/Rome',
                    hour: '2-digit',
                    minute: '2-digit',
                });
    const [location, setLocation] = useState(draft.location);
    const available = services.filter(
        (s) =>
            (!location || s.location_id === Number(location)) &&
            operators.some((op) => enabled(op, s.id)),
    );
    const initial =
        available.find((s) => s.id === Number(draft.service)) ??
        available.find((s) =>
            operators.some(
                (op) =>
                    (!draft.operator || op.id === Number(draft.operator)) &&
                    enabled(op, s.id),
            ),
        );
    const firstOperator = (id: number) => {
        const eligible = operators.filter((op) => enabled(op, id));
        return String(
            eligible.find((op) => op.id === Number(draft.operator))?.id ??
                eligible[0]?.id ??
                '',
        );
    };
    const form = useForm({
        day: draft.day,
        view,
        customer: event?.customer ?? '',
        phone: event?.phone ?? '',
        email: event?.email ?? '',
        notify_customer: event?.notify_customer ?? true,
        service_id: event
            ? String(event.service_id)
            : String(initial?.id ?? ''),
        operator_id: event
            ? String(event.operator_id)
            : firstOperator(initial?.id ?? 0),
        starts: event?.starts.slice(0, 5) ?? '',
    });
    const { day, service_id, operator_id, starts } = form.data;
    const service = available.find((s) => s.id === Number(service_id));
    const eligible = operators.filter(
        (op) => service && enabled(op, service.id),
    );
    const ready =
        !!day &&
        day >= today &&
        eligible.some((op) => op.id === Number(operator_id));
    const [slots, setSlots] = useState<Record<string, string> | null>(null);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        if (!ready || event?.outcome) return;
        const controller = new AbortController();
        const params = new URLSearchParams({
            day,
            service_id,
            operator_id,
            except: String(event?.id ?? ''),
        });
        setSlots(null);
        setFailed(false);
        fetch(url + '/slots?' + params, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((result) => {
                if (!controller.signal.aborted) setSlots(result.slots);
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [
        day,
        service_id,
        operator_id,
        event?.id,
        event?.outcome,
        ready,
        url,
        retry,
    ]);

    function change(values: Partial<typeof form.data>) {
        setSlots(null);
        form.clearErrors();
        form.setData((current) => ({ ...current, ...values, starts: '' }));
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) close();
            }}
        >
            <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>
                        {event?.outcome
                            ? 'Dettagli appuntamento'
                            : event
                              ? 'Modifica appuntamento'
                              : 'Nuovo appuntamento'}
                    </DialogTitle>
                    <DialogDescription>
                        {company.name} ·{' '}
                        {label(draft.day, { dateStyle: 'full' })}
                    </DialogDescription>
                </DialogHeader>
                {event && (started || event.outcome) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
                        <div>
                            <strong>{event.customer}</strong>
                            <p>
                                {event.starts.slice(0, 5)} –{' '}
                                {event.ends.slice(0, 5)} ·{' '}
                                {
                                    services.find(
                                        (s) => s.id === event.service_id,
                                    )?.name
                                }
                            </p>
                        </div>
                        <AppointmentOutcome
                            company={company.id}
                            event={event}
                            saved={close}
                        />
                    </div>
                )}
                {event?.outcome ? (
                    <Button variant="outline" onClick={close}>
                        Chiudi
                    </Button>
                ) : (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!service || !ready || !slots?.[starts]) return;
                            const options = {
                                onSuccess: () => saved(service, operator_id),
                                onError: () => setRetry((n) => n + 1),
                            };
                            if (event) form.put(url + '/' + event.id, options);
                            else form.post(url, options);
                        }}
                    >
                        <fieldset
                            disabled={form.processing}
                            className="grid gap-4 text-sm"
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label>
                                    Cliente
                                    <Input
                                        required
                                        maxLength={150}
                                        value={form.data.customer}
                                        placeholder="Nome e cognome"
                                        onChange={(e) =>
                                            form.setData(
                                                'customer',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                                <label>
                                    Telefono (facoltativo)
                                    <Input
                                        type="tel"
                                        maxLength={40}
                                        value={form.data.phone}
                                        onChange={(e) =>
                                            form.setData(
                                                'phone',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                            <label>
                                Email (facoltativa)
                                <Input
                                    type="email"
                                    maxLength={255}
                                    value={form.data.email}
                                    onChange={(e) =>
                                        form.setData('email', e.target.value)
                                    }
                                />
                            </label>
                            <label className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3">
                                <input
                                    type="checkbox"
                                    className="mt-0.5 size-4 shrink-0 accent-primary"
                                    checked={form.data.notify_customer}
                                    disabled={
                                        !form.data.email.trim() && !event?.email
                                    }
                                    onChange={(e) =>
                                        form.setData(
                                            'notify_customer',
                                            e.target.checked,
                                        )
                                    }
                                />
                                <span>
                                    Avvisa il cliente via email
                                    <small className="mt-1 block text-muted-foreground">
                                        {form.data.email.trim()
                                            ? 'Include la comunicazione per questa operazione e il promemoria 24 ore prima.'
                                            : 'Inserisci un indirizzo email per inviare gli avvisi.'}{' '}
                                        L’operatore riceve sempre gli avvisi.
                                    </small>
                                </span>
                            </label>
                            <label>
                                Sede
                                <select
                                    className={selectStyle}
                                    value={location}
                                    onChange={(e) => {
                                        setLocation(e.target.value);
                                        change({
                                            service_id: '',
                                            operator_id: '',
                                        });
                                    }}
                                >
                                    <option value="">Tutte le sedi</option>
                                    {locations.map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {l.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Servizio
                                <select
                                    className={selectStyle}
                                    required
                                    value={service_id}
                                    onChange={(e) =>
                                        change({
                                            service_id: e.target.value,
                                            operator_id: firstOperator(
                                                Number(e.target.value),
                                            ),
                                        })
                                    }
                                >
                                    <option value="">Seleziona servizio</option>
                                    {available.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} · {s.duration_minutes} min
                                            ·{' '}
                                            {
                                                locations.find(
                                                    (l) =>
                                                        l.id === s.location_id,
                                                )?.name
                                            }
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {!available.length && (
                                <p>
                                    Nessun servizio con operatori abilitati per
                                    questa sede.
                                </p>
                            )}
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label>
                                    Operatore
                                    <select
                                        required
                                        disabled={personal}
                                        className={selectStyle}
                                        value={operator_id}
                                        onChange={(e) =>
                                            change({
                                                operator_id: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">
                                            Seleziona operatore
                                        </option>
                                        {eligible.map((op) => (
                                            <option key={op.id} value={op.id}>
                                                {op.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Data
                                    <Input
                                        type="date"
                                        required
                                        min={today}
                                        value={day}
                                        onChange={(e) =>
                                            change({ day: e.target.value })
                                        }
                                    />
                                </label>
                            </div>
                            <div aria-live="polite">
                                <h3 className="mb-2 font-semibold">
                                    Orari disponibili{' '}
                                    {slots?.[starts] &&
                                        '· ' + starts + ' – ' + slots[starts]}
                                </h3>
                                {!ready ? (
                                    <p>
                                        Seleziona un servizio, un operatore e
                                        una data da oggi in poi.
                                    </p>
                                ) : failed ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setRetry((n) => n + 1)}
                                    >
                                        Ricarica disponibilità
                                    </Button>
                                ) : !slots ? (
                                    'Caricamento…'
                                ) : !Object.keys(slots).length ? (
                                    'Nessun orario libero. Prova un altro giorno o operatore.'
                                ) : (
                                    <div className="grid max-h-40 grid-cols-4 gap-1.5 overflow-y-auto p-1 sm:grid-cols-6">
                                        {Object.keys(slots).map((t) => (
                                            <Button
                                                key={t}
                                                type="button"
                                                size="sm"
                                                aria-pressed={t === starts}
                                                variant={
                                                    t === starts
                                                        ? 'default'
                                                        : 'outline'
                                                }
                                                onClick={() => {
                                                    form.clearErrors();
                                                    form.setData('starts', t);
                                                }}
                                            >
                                                {t}
                                            </Button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {Object.values(form.errors).map((error, i) => (
                                <p
                                    role="alert"
                                    key={i}
                                    className="text-destructive"
                                >
                                    {error}
                                </p>
                            ))}
                            <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                                {event && (
                                    <ConfirmAction
                                        trigger={
                                            <Button
                                                className="mr-auto text-destructive"
                                                variant="ghost"
                                                type="button"
                                            >
                                                <Trash2 />
                                                Annulla appuntamento
                                            </Button>
                                        }
                                        title="Annullare l’appuntamento?"
                                        description="L’orario verrà liberato. L’annullamento è definitivo."
                                        confirmLabel="Sì, annulla appuntamento"
                                        onConfirm={(finish) =>
                                            form.delete(url + '/' + event.id, {
                                                preserveScroll: true,
                                                onSuccess: close,
                                                onFinish: finish,
                                                onError: (errors) =>
                                                    toast.error(
                                                        errors.starts ||
                                                            'Impossibile annullare l’appuntamento.',
                                                    ),
                                            })
                                        }
                                    >
                                        <div className="space-y-2 rounded-xl border bg-muted/40 p-4 text-sm">
                                            <strong className="block text-base break-words">
                                                {event.customer}
                                            </strong>
                                            <p>
                                                {
                                                    services.find(
                                                        (s) =>
                                                            s.id ===
                                                            event.service_id,
                                                    )?.name
                                                }{' '}
                                                ·{' '}
                                                {
                                                    operators.find(
                                                        (o) =>
                                                            o.id ===
                                                            event.operator_id,
                                                    )?.name
                                                }
                                            </p>
                                            <p className="flex items-center gap-2">
                                                <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                                                {label(event.day, {
                                                    dateStyle: 'full',
                                                })}
                                            </p>
                                            <p className="flex items-center gap-2">
                                                <Clock3 className="size-4 text-muted-foreground" />
                                                {event.starts.slice(0, 5)} –{' '}
                                                {event.ends.slice(0, 5)}
                                            </p>
                                        </div>
                                        <div className="flex items-start gap-2 text-sm text-muted-foreground">
                                            {form.data.notify_customer &&
                                            event.email ? (
                                                <>
                                                    <Mail className="mt-0.5 size-4 shrink-0" />
                                                    <span className="break-all">
                                                        Avviso all’operatore e a{' '}
                                                        {event.email}
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <Mail className="mt-0.5 size-4 shrink-0" />
                                                    Avviso solo all’operatore.
                                                </>
                                            )}
                                        </div>
                                    </ConfirmAction>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={close}
                                >
                                    Chiudi
                                </Button>
                                <Button disabled={!ready || !slots?.[starts]}>
                                    {event ? 'Salva modifiche' : 'Prenota'}
                                </Button>
                            </div>
                        </fieldset>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}

function CompanyHeader({
    company,
    bookingPath,
}: Pick<Props, 'company' | 'bookingPath'>) {
    return (
        <header className="flex flex-wrap items-center gap-3 border-b pb-5">
            <h1 className="mr-auto text-2xl font-semibold tracking-tight">
                {company.name}
            </h1>
            <Button asChild variant="outline">
                <Link href={'/admin/companies/' + company.id + '/hours'}>
                    <Clock3 />
                    Orari e disponibilità
                </Link>
            </Button>
            {bookingPath && (
                <>
                    <CopyBookingLink path={bookingPath} />
                    <Button asChild variant="outline">
                        <a
                            href={bookingPath}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Apri modulo
                            <ExternalLink />
                        </a>
                    </Button>
                </>
            )}
        </header>
    );
}

export default function Calendar(data: Props) {
    useEffect(() => {
        const anchor = window.location.hash.slice(1);
        if (/^appointment-\d+$/.test(anchor)) {
            document
                .getElementById(anchor)
                ?.scrollIntoView({ block: 'center' });
        }
    }, [data.date]);
    const {
        company,
        companies,
        isSuperAdmin,
        personal,
        days,
        today,
        date,
        events,
        services,
        locations,
        operators,
        view,
    } = data;
    const [location, setLocation] = useState('');
    const [service, setService] = useState('');
    const [operator, setOperator] = useState('');
    const [draft, setDraft] = useState<Draft | null>(null);
    const month = view === 'month';
    const filtered = events.filter(
        (e) =>
            (!location || e.location_id === Number(location)) &&
            (!service || e.service_id === Number(service)) &&
            (!operator || e.operator_id === Number(operator)),
    );
    const offered = services.filter(
        (s) =>
            (!location || Number(location) === s.location_id) &&
            (!service || Number(service) === s.id) &&
            operators.some(
                (op) =>
                    (!operator || Number(operator) === op.id) &&
                    enabled(op, s.id),
            ),
    );

    function visit(target: string, mode = view) {
        router.get(
            base(company),
            { date: target, view: mode },
            { preserveState: true, preserveScroll: true },
        );
    }

    function move(step: number) {
        const d = parse(date);
        if (month) d.setUTCMonth(d.getUTCMonth() + step, 1);
        else d.setUTCDate(d.getUTCDate() + step * days.length);
        visit(d.toISOString().slice(0, 10));
    }

    function open(day: string, booking?: Booking) {
        setDraft({
            day,
            booking,
            location: booking ? String(booking.location_id) : location,
            service: booking ? String(booking.service_id) : service,
            operator: booking ? String(booking.operator_id) : operator,
        });
    }

    const heading = month
        ? label(date, { month: 'long', year: 'numeric' })
        : view === 'day'
          ? label(date, { dateStyle: 'full' })
          : label(days[0].date, { day: 'numeric', month: 'short' }) +
            ' – ' +
            label(days[6].date, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });

    const content = (
        <div className="min-w-0 space-y-4">
            <Head title={company.name + ' · Calendario'} />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-xl font-semibold">
                    <CalendarDays className="size-5 text-primary" />{' '}
                    {personal ? 'Il mio calendario' : 'Calendario'}
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                        {filtered.length}
                    </span>
                </h2>
                <Button
                    disabled={!offered.length}
                    onClick={() => open(date < today ? today : date)}
                >
                    <Plus /> Nuovo appuntamento
                </Button>
            </div>
            <div className="flex flex-wrap gap-3">
                <select
                    aria-label="Filtra per sede"
                    className={selectStyle + ' flex-1 basis-44'}
                    value={location}
                    onChange={(e) => {
                        setLocation(e.target.value);
                        setService('');
                    }}
                >
                    <option value="">Tutte le sedi</option>
                    {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                            {l.name}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Filtra per servizio"
                    className={selectStyle + ' flex-1 basis-44'}
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                >
                    <option value="">Tutti i servizi</option>
                    {services
                        .filter(
                            (s) =>
                                !location || Number(location) === s.location_id,
                        )
                        .map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                                {!location &&
                                    ' · ' +
                                        locations.find(
                                            (l) => l.id === s.location_id,
                                        )?.name}
                            </option>
                        ))}
                </select>
                {!personal && (
                    <select
                        aria-label="Filtra per operatore"
                        className={selectStyle + ' flex-1 basis-44'}
                        value={operator}
                        onChange={(e) => setOperator(e.target.value)}
                    >
                        <option value="">Tutti gli operatori</option>
                        {operators.map((op) => (
                            <option key={op.id} value={op.id}>
                                {op.name}
                            </option>
                        ))}
                    </select>
                )}
                {(service || location || operator) && (
                    <Button
                        variant="ghost"
                        onClick={() => {
                            setService('');
                            setLocation('');
                            setOperator('');
                        }}
                    >
                        Azzera filtri
                    </Button>
                )}
            </div>
            {!offered.length && (
                <p className="text-sm text-muted-foreground">
                    {location || service || operator
                        ? 'Nessun operatore abilitato per i filtri selezionati.'
                        : isSuperAdmin
                          ? 'Per prenotare, assegna almeno un servizio nella sezione Operatori.'
                          : 'Nessun servizio assegnato. Contatta il super admin.'}
                </p>
            )}
            <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
                    <div className="flex flex-wrap items-center gap-1">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => visit(today)}
                        >
                            Oggi
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Periodo precedente"
                            onClick={() => move(-1)}
                        >
                            <ChevronLeft />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Periodo successivo"
                            onClick={() => move(1)}
                        >
                            <ChevronRight />
                        </Button>
                        <h3 className="font-semibold first-letter:uppercase">
                            {heading}
                        </h3>
                    </div>
                    <div className="flex rounded-xl bg-muted p-1">
                        {(Object.keys(views) as View[]).map((mode) => (
                            <Button
                                key={mode}
                                size="sm"
                                variant={view === mode ? 'default' : 'ghost'}
                                aria-pressed={view === mode}
                                onClick={() => visit(date, mode)}
                            >
                                {views[mode]}
                            </Button>
                        ))}
                    </div>
                </header>
                <div
                    className={
                        month
                            ? 'grid grid-cols-7'
                            : view === 'week'
                              ? 'grid lg:grid-cols-7'
                              : ''
                    }
                >
                    {month &&
                        ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(
                            (name) => (
                                <div
                                    key={name}
                                    className="bg-muted/50 py-2 text-center text-xs text-muted-foreground"
                                >
                                    {name}
                                </div>
                            ),
                        )}
                    {days.map((day) => {
                        const items = filtered.filter(
                            (e) => e.day === day.date,
                        );
                        const isToday = today === day.date;
                        const blocks = day.blocks.filter(
                            (b) =>
                                !b.operator_id ||
                                !operator ||
                                b.operator_id === Number(operator),
                        );
                        const canAdd =
                            day.date >= today &&
                            day.hours.length > 0 &&
                            operators.some(
                                (op) =>
                                    (!operator || op.id === Number(operator)) &&
                                    offered.some((s) => enabled(op, s.id)) &&
                                    !blocks.some(
                                        (b) =>
                                            b.operator_id === op.id &&
                                            !b.starts,
                                    ),
                            );
                        const conflicts = items.filter((e) =>
                            blocks.some(
                                (b) =>
                                    (!b.operator_id ||
                                        b.operator_id === e.operator_id) &&
                                    (!b.starts ||
                                        (b.ends &&
                                            e.starts.slice(0, 5) <
                                                b.ends.slice(0, 5) &&
                                            e.ends.slice(0, 5) >
                                                b.starts.slice(0, 5))),
                            ),
                        );
                        return (
                            <article
                                key={day.date}
                                className={`min-w-0 border-r border-b p-1 sm:p-2 ${month ? 'min-h-24 sm:min-h-32' : view === 'week' ? 'lg:min-h-72' : 'p-4 sm:p-5'} ${isToday ? 'bg-primary/5' : month && day.date.slice(0, 7) !== date.slice(0, 7) ? 'bg-muted/60' : ''}`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                    <button
                                        className={`rounded-lg px-1.5 py-1 text-sm font-semibold hover:underline ${isToday ? 'bg-primary text-primary-foreground' : ''}`}
                                        aria-label={label(day.date, {
                                            dateStyle: 'full',
                                        })}
                                        onClick={() => visit(day.date, 'day')}
                                    >
                                        {month
                                            ? Number(day.date.slice(-2))
                                            : label(day.date, {
                                                  weekday: 'short',
                                                  day: 'numeric',
                                                  month: 'short',
                                              })}
                                    </button>
                                    {month && canAdd && (
                                        <button
                                            className="hidden rounded-md p-1 text-primary hover:bg-muted sm:block"
                                            aria-label={
                                                'Prenota il ' + day.date
                                            }
                                            onClick={() => open(day.date)}
                                        >
                                            <Plus className="size-4" />
                                        </button>
                                    )}
                                </div>
                                {month && blocks.length > 0 && (
                                    <TooltipProvider delayDuration={150}>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    className="my-1 block w-full rounded-md bg-amber-100 p-1 text-left text-xs text-amber-950"
                                                    onClick={() =>
                                                        visit(day.date, 'day')
                                                    }
                                                >
                                                    {blocks.some(
                                                        (b) => !b.operator_id,
                                                    )
                                                        ? 'Chiusura'
                                                        : 'Assenza'}
                                                    {blocks.length > 1 &&
                                                        ' +' +
                                                            (blocks.length - 1)}
                                                    {conflicts.length > 0 && (
                                                        <strong className="block">
                                                            Da gestire ·{' '}
                                                            {conflicts.length}
                                                        </strong>
                                                    )}
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent
                                                collisionPadding={10}
                                                sideOffset={6}
                                                className="max-w-[min(20rem,90vw)] rounded-xl p-3 shadow-lg"
                                            >
                                                <strong className="capitalize">
                                                    {label(day.date, {
                                                        dateStyle: 'full',
                                                    })}
                                                </strong>
                                                <div className="mt-1 max-h-[45vh] divide-y divide-current/20 overflow-y-auto">
                                                    {blocks.map((b, i) => (
                                                        <div
                                                            key={i}
                                                            className="py-1.5 break-words"
                                                        >
                                                            <div className="font-semibold">
                                                                {b.operator_id
                                                                    ? (operators.find(
                                                                          (o) =>
                                                                              o.id ===
                                                                              b.operator_id,
                                                                      )?.name ??
                                                                      'Operatore')
                                                                    : 'Chiusura aziendale'}
                                                            </div>
                                                            {b.reason} ·{' '}
                                                            {b.starts && b.ends
                                                                ? b.starts.slice(
                                                                      0,
                                                                      5,
                                                                  ) +
                                                                  ' – ' +
                                                                  b.ends.slice(
                                                                      0,
                                                                      5,
                                                                  )
                                                                : 'Intera giornata'}
                                                        </div>
                                                    ))}
                                                </div>
                                            </TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                )}
                                {!month && blocks.length > 0 && (
                                    <button
                                        className="my-1 block w-full rounded-md bg-amber-100 p-1 text-left text-xs text-amber-950"
                                        onClick={() => visit(day.date, 'day')}
                                    >
                                        {blocks.map((b, i) => (
                                            <span key={i} className="block">
                                                {b.operator_id
                                                    ? operators.find(
                                                          (o) =>
                                                              o.id ===
                                                              b.operator_id,
                                                      )?.name + ' · '
                                                    : ''}
                                                {b.reason}{' '}
                                                {b.starts &&
                                                    b.starts.slice(0, 5) +
                                                        ' – ' +
                                                        b.ends?.slice(0, 5)}
                                            </span>
                                        ))}
                                        {conflicts.length > 0 && (
                                            <strong className="block">
                                                Da gestire · {conflicts.length}
                                            </strong>
                                        )}
                                    </button>
                                )}
                                {!month && (
                                    <div className="my-2 text-xs text-muted-foreground">
                                        {day.hours.length
                                            ? day.hours.map((p) => (
                                                  <div key={p.start}>
                                                      {p.start} – {p.end}
                                                  </div>
                                              ))
                                            : 'Chiuso'}
                                    </div>
                                )}
                                {month && items.length > 0 && (
                                    <button
                                        className="w-full rounded-md bg-primary/10 py-1 text-xs text-primary sm:hidden"
                                        onClick={() => visit(day.date, 'day')}
                                    >
                                        {items.length}
                                    </button>
                                )}
                                {view === 'day' && !items.length && (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        {location || service || operator
                                            ? 'Nessun appuntamento con questi filtri.'
                                            : 'Nessun appuntamento per questa giornata.'}
                                    </p>
                                )}
                                <div
                                    className={
                                        month
                                            ? 'hidden space-y-1 sm:block'
                                            : 'space-y-2'
                                    }
                                >
                                    {(month ? items.slice(0, 2) : items).map(
                                        (e) => {
                                            const name = services.find(
                                                (s) => s.id === e.service_id,
                                            )?.name;
                                            const person = operators.find(
                                                (op) => op.id === e.operator_id,
                                            )?.name;
                                            const site = locations.find(
                                                (l) => l.id === e.location_id,
                                            )?.name;
                                            if (view === 'day' && !personal) {
                                                return (
                                                    <button
                                                        id={
                                                            'appointment-' +
                                                            e.id
                                                        }
                                                        key={e.id}
                                                        onClick={() =>
                                                            open(day.date, e)
                                                        }
                                                        className="grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded-xl border bg-card p-4 text-left text-sm hover:border-primary focus-visible:ring-2 md:grid-cols-[8rem_1fr_1fr_1fr_auto]"
                                                    >
                                                        <strong className="text-primary tabular-nums">
                                                            {e.starts.slice(
                                                                0,
                                                                5,
                                                            )}{' '}
                                                            –{' '}
                                                            {e.ends.slice(0, 5)}
                                                        </strong>
                                                        <span className="col-start-1 font-semibold break-words md:col-auto">
                                                            {e.customer}
                                                            {e.outcome ? (
                                                                <small className="block">
                                                                    {
                                                                        outcomes[
                                                                            e
                                                                                .outcome
                                                                        ]
                                                                    }
                                                                </small>
                                                            ) : (
                                                                conflicts.includes(
                                                                    e,
                                                                ) && (
                                                                    <small className="block text-amber-700 dark:text-amber-300">
                                                                        Da
                                                                        riprogrammare
                                                                    </small>
                                                                )
                                                            )}
                                                        </span>
                                                        <span className="col-start-1 break-words md:col-auto">
                                                            {name}
                                                            <small className="block text-muted-foreground">
                                                                {site}
                                                            </small>
                                                        </span>
                                                        <span className="col-start-1 break-words md:col-auto">
                                                            <small className="text-muted-foreground md:block">
                                                                Operatore{' '}
                                                            </small>
                                                            {person}
                                                        </span>
                                                        <ChevronRight className="col-start-2 row-start-1 size-4 text-muted-foreground md:col-auto md:row-auto" />
                                                    </button>
                                                );
                                            }
                                            return (
                                                <button
                                                    id={'appointment-' + e.id}
                                                    key={e.id}
                                                    onClick={() =>
                                                        open(day.date, e)
                                                    }
                                                    title={[
                                                        e.customer,
                                                        name,
                                                        person,
                                                        site,
                                                    ].join(' · ')}
                                                    className="block w-full rounded-lg border-l-4 border-primary bg-primary/10 p-2 text-left text-xs hover:bg-primary/20 focus-visible:ring-2"
                                                >
                                                    <span className="block font-semibold text-primary tabular-nums">
                                                        {e.starts.slice(0, 5)}
                                                        {!month &&
                                                            ' – ' +
                                                                e.ends.slice(
                                                                    0,
                                                                    5,
                                                                )}
                                                    </span>
                                                    <span className="block truncate font-medium">
                                                        {conflicts.includes(
                                                            e,
                                                        ) && '⚠ '}
                                                        {e.customer}
                                                    </span>
                                                    {e.outcome && (
                                                        <small>
                                                            {
                                                                outcomes[
                                                                    e.outcome
                                                                ]
                                                            }
                                                        </small>
                                                    )}
                                                    {!month && (
                                                        <>
                                                            <span className="block truncate">
                                                                {name} · {site}
                                                            </span>
                                                            {!personal && (
                                                                <span className="block truncate text-muted-foreground">
                                                                    {person}
                                                                </span>
                                                            )}
                                                        </>
                                                    )}
                                                </button>
                                            );
                                        },
                                    )}
                                    {month && items.length > 2 && (
                                        <button
                                            className="text-xs text-primary"
                                            onClick={() =>
                                                visit(day.date, 'day')
                                            }
                                        >
                                            + altri {items.length - 2}
                                        </button>
                                    )}
                                </div>
                                {canAdd && (
                                    <button
                                        aria-label={
                                            'Nuovo appuntamento il ' + day.date
                                        }
                                        onClick={() => open(day.date)}
                                        className={
                                            month
                                                ? 'block min-h-8 w-full rounded-lg hover:bg-primary/5'
                                                : 'mt-3 flex min-h-12 w-full items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-primary hover:bg-primary/5'
                                        }
                                    >
                                        {!month && (
                                            <>
                                                <Plus className="size-3" />{' '}
                                                Prenota
                                            </>
                                        )}
                                    </button>
                                )}
                                {!canAdd &&
                                    view === 'week' &&
                                    !items.length && (
                                        <p className="text-xs text-muted-foreground">
                                            Nessun appuntamento
                                        </p>
                                    )}
                            </article>
                        );
                    })}
                </div>
            </section>
            {draft && (
                <Editor
                    data={data}
                    draft={draft}
                    close={() => setDraft(null)}
                    saved={(chosen, person) => {
                        if (location) setLocation(String(chosen.location_id));
                        if (service) setService(String(chosen.id));
                        if (operator) setOperator(person);
                        setDraft(null);
                    }}
                />
            )}
        </div>
    );
    if (!personal && !isSuperAdmin) {
        return (
            <main className="mx-auto w-full max-w-7xl min-w-0 space-y-6 p-4 md:p-8">
                <CompanyHeader
                    company={company}
                    bookingPath={data.bookingPath}
                />
                {content}
            </main>
        );
    }
    return personal ? (
        <main className="min-w-0 p-4 md:p-8">
            <h1 className="mb-4 text-2xl font-semibold">{company.name}</h1>
            {content}
        </main>
    ) : (
        <CompanyWorkspaceLayout
            company={company}
            companies={companies}
            isSuperAdmin={isSuperAdmin}
            activeSection="calendar"
        >
            {content}
        </CompanyWorkspaceLayout>
    );
}

Calendar.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
