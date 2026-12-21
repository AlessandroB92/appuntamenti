import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Building2, CalendarDays, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { dashboard } from '@/routes';

type Props = {
    role: 'super_admin' | 'company_admin' | 'operator';
    companyCount: number | null;
    userCount: number | null;
};

export default function Dashboard({ role, companyCount, userCount }: Props) {
    const isSuperAdmin = role === 'super_admin';
    const isCompanyAdmin = role === 'company_admin';

    return (
        <>
            <Head title="Dashboard" />
            <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-7 p-4 md:gap-9 md:p-8">
                <section className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-teal-800 via-teal-700 to-cyan-700 px-6 py-8 text-white shadow-lg shadow-teal-950/10 md:px-9 md:py-10">
                    <div className="absolute -top-20 -right-10 -z-10 size-72 rounded-full border border-white/10" />
                    <div className="absolute -top-12 -right-2 -z-10 size-56 rounded-full border border-white/10" />
                    <div className="max-w-2xl">
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-teal-50 ring-1 ring-white/15">
                            <CalendarDays className="size-3.5" />
                            Piattaforma appuntamenti
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                            {isSuperAdmin
                                ? 'Panoramica piattaforma'
                                : isCompanyAdmin
                                  ? 'Area aziendale'
                                  : 'Il mio calendario'}
                        </h1>
                        <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/90 md:text-base">
                            {isSuperAdmin
                                ? 'Apri un’azienda per gestire configurazioni e account dal suo spazio dedicato.'
                                : isCompanyAdmin
                                  ? 'Accedi alla tua azienda per gestire orari e appuntamenti.'
                                  : 'Qui troverai il tuo calendario e gli appuntamenti assegnati.'}
                        </p>
                    </div>
                </section>

                {isSuperAdmin ? (
                    <>
                        <section
                            aria-label="Riepilogo piattaforma"
                            className="grid gap-4 sm:grid-cols-2"
                        >
                            <SummaryCard
                                icon={Building2}
                                label="Aziende"
                                value={companyCount ?? 0}
                                tone="teal"
                            />
                            <Link
                                href="/admin/users"
                                className="rounded-xl transition-shadow hover:shadow-md"
                            >
                                <SummaryCard
                                    icon={UsersRound}
                                    label="Utenti aziendali"
                                    value={userCount ?? 0}
                                    tone="sky"
                                />
                            </Link>
                        </section>
                        <Card className="max-w-3xl border-border/70 shadow-sm">
                            <CardHeader>
                                <CardTitle>Gestisci le aziende</CardTitle>
                                <CardDescription>
                                    Ogni azienda ha una propria area con le
                                    relative impostazioni e persone.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button asChild className="gap-2">
                                    <Link
                                        href="/admin/companies"
                                        prefetch
                                        cacheFor="2s"
                                    >
                                        Apri elenco aziende{' '}
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    </>
                ) : isCompanyAdmin ? (
                    <Card className="max-w-3xl border-border/70 shadow-sm">
                        <CardHeader>
                            <CardTitle>La tua azienda</CardTitle>
                            <CardDescription>
                                Orari e appuntamenti saranno raccolti nella
                                stessa area.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Button asChild>
                                <Link href="/azienda">Apri area aziendale</Link>
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <Card className="max-w-3xl border-border/70 shadow-sm">
                        <CardHeader>
                            <CardTitle>Calendario personale</CardTitle>
                            <CardDescription>
                                La vista degli appuntamenti assegnati sarà
                                disponibile qui.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}
            </main>
        </>
    );
}

function SummaryCard({
    icon: Icon,
    label,
    value,
    tone,
}: {
    icon: typeof Building2;
    label: string;
    value: number;
    tone: 'teal' | 'sky';
}) {
    const colors =
        tone === 'teal'
            ? 'bg-teal-600/10 text-teal-700 dark:text-teal-300'
            : 'bg-sky-600/10 text-sky-700 dark:text-sky-300';

    return (
        <Card className="border-border/70 shadow-sm transition-shadow hover:shadow-md">
            <CardContent className="flex items-center justify-between p-5 md:p-6">
                <div>
                    <p className="text-sm font-medium text-muted-foreground">
                        {label}
                    </p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">
                        {value}
                    </p>
                </div>
                <div
                    className={`flex size-12 items-center justify-center rounded-xl ${colors}`}
                >
                    <Icon className="size-6" />
                </div>
            </CardContent>
        </Card>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: dashboard() }],
};
