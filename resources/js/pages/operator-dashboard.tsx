import { Head, Link, usePoll } from '@inertiajs/react';
import {
    ArrowUpRight,
    CalendarDays,
    CalendarOff,
    CheckCircle2,
    Clock3,
    MapPin,
    UserX,
} from 'lucide-react';
import {
    AppointmentOutcome,
    type Outcome,
} from '@/components/appointment-outcome';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes';

type Entry = {
    id: number;
    day: string;
    starts: string;
    ends: string;
    customer: string;
    outcome: Outcome;
    service: string;
    location: string;
};
type Props = {
    company: { id: number; name: string };
    today: string;
    time: string;
    agenda: Entry[];
    upcoming: Entry | null;
};
const date = (day: string) =>
    new Date(day + 'T12:00:00Z').toLocaleDateString('it-IT', {
        dateStyle: 'full',
        timeZone: 'UTC',
    });
const range = (e: Entry) => e.starts.slice(0, 5) + ' – ' + e.ends.slice(0, 5);

export default function OperatorDashboard({
    company,
    today,
    time,
    agenda,
    upcoming,
}: Props) {
    usePoll(60000);
    const root = '/admin/companies/' + company.id;
    const pending = agenda.filter((e) => !e.outcome);
    const future = pending.filter((e) => e.starts.slice(0, 5) > time);
    const current = pending.find(
        (e) => e.starts.slice(0, 5) <= time && e.ends.slice(0, 5) > time,
    );
    const next = future[0] ?? upcoming;
    const stats = [
        {
            label: 'Totale oggi',
            count: agenda.length,
            icon: CalendarDays,
            style: 'bg-blue-100 text-blue-800',
        },
        {
            label: 'Da svolgere',
            count: future.length,
            icon: Clock3,
            style: 'bg-amber-100 text-amber-800',
        },
        {
            label: 'Completati',
            count: agenda.filter((e) => e.outcome === 'completed').length,
            icon: CheckCircle2,
            style: 'bg-emerald-100 text-emerald-800',
        },
        {
            label: 'Clienti assenti',
            count: agenda.filter((e) => e.outcome === 'no_show').length,
            icon: UserX,
            style: 'bg-rose-100 text-rose-800',
        },
    ];
    return (
        <main className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
            <Head title="La mia giornata" />
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">
                        {company.name}
                    </p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                        La mia giornata
                    </h1>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                        <Link href={root + '/hours'}>
                            <CalendarOff />
                            Le mie assenze
                        </Link>
                    </Button>
                    <Button asChild>
                        <Link href={root + '/calendar'}>
                            <CalendarDays />
                            Calendario
                        </Link>
                    </Button>
                </div>
            </header>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map((s) => (
                    <div
                        key={s.label}
                        className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm"
                    >
                        <s.icon
                            className={'size-10 rounded-xl p-2.5 ' + s.style}
                        />
                        <div>
                            <div className="text-sm text-muted-foreground">
                                {s.label}
                            </div>
                            <strong className="text-2xl tabular-nums">
                                {s.count}
                            </strong>
                        </div>
                    </div>
                ))}
            </div>
            <section className="relative isolate overflow-hidden rounded-2xl bg-linear-to-br from-teal-950 to-teal-700 p-6 text-white md:p-8">
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 158"
                    className="absolute right-0 bottom-0 -z-10 hidden w-1/3 md:block"
                >
                    <use href="/booking-art.svg#landscape" />
                </svg>
                <div className="md:max-w-[65%]">
                    <h2 className="flex items-center gap-2 text-sm font-medium text-teal-100">
                        <Clock3 className="size-4" />
                        Prossimo appuntamento
                    </h2>
                    {next ? (
                        <>
                            <p className="mt-4 font-medium">
                                {next.day === today
                                    ? 'Oggi'
                                    : date(next.day)} ·{' '}
                                {range(next)}
                            </p>
                            <h3 className="my-1 text-2xl font-semibold">
                                {next.customer}
                            </h3>
                            <p className="flex flex-wrap items-center gap-2 text-sm">
                                {next.service}
                                <MapPin className="size-4" />
                                {next.location}
                            </p>
                            <Link
                                href={
                                    root + '/calendar?view=day&date=' + next.day
                                }
                                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-teal-900"
                            >
                                Apri giornata{' '}
                                <ArrowUpRight className="size-4" />
                            </Link>
                        </>
                    ) : (
                        <p className="mt-4 text-xl font-semibold">
                            Nessun altro appuntamento in programma
                        </p>
                    )}
                </div>
            </section>
            <section className="divide-y rounded-2xl border bg-card shadow-sm">
                <header className="flex flex-wrap items-center justify-between gap-2 p-5">
                    <h2 className="text-lg font-semibold capitalize">
                        {date(today)}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                        Aggiornato alle {time} · Ora italiana
                    </span>
                </header>
                {!agenda.length && (
                    <p className="p-8 text-center text-muted-foreground">
                        Oggi non hai appuntamenti.
                    </p>
                )}
                {agenda.map((e) => (
                    <article
                        key={e.id}
                        className={
                            'flex flex-wrap items-center gap-4 p-5 ' +
                            (current === e ? 'bg-teal-500/10' : '')
                        }
                    >
                        <div className="w-32 text-sm font-semibold tabular-nums">
                            {range(e)}
                            {!e.outcome && !future.includes(e) && (
                                <p className="mt-1 text-xs text-primary">
                                    {current === e
                                        ? 'In corso'
                                        : 'Da verificare'}
                                </p>
                            )}
                        </div>
                        <div className="min-w-36 flex-1">
                            <strong>{e.customer}</strong>
                            <p className="text-sm text-muted-foreground">
                                {e.service} · {e.location}
                            </p>
                        </div>
                        {future.includes(e) ? (
                            <span className="text-sm text-muted-foreground">
                                In programma
                            </span>
                        ) : (
                            <AppointmentOutcome
                                company={company.id}
                                event={e}
                            />
                        )}
                    </article>
                ))}
            </section>
        </main>
    );
}
OperatorDashboard.layout = {
    breadcrumbs: [{ title: 'La mia giornata', href: dashboard() }],
};
