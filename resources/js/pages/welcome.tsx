import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, CalendarCheck2, Clock3, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppLogoIcon from '@/components/app-logo-icon';
import { dashboard, login } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Gestione appuntamenti" />
            <main className="relative min-h-screen overflow-hidden bg-background">
                <div className="absolute -top-40 -right-36 size-[520px] rounded-full bg-teal-500/10 blur-3xl" />
                <div className="absolute -bottom-48 -left-36 size-[520px] rounded-full bg-sky-500/10 blur-3xl" />

                <header className="relative mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
                    <div className="flex items-center gap-3">
                        <AppLogoIcon className="size-10" />
                        <span className="font-semibold tracking-tight">
                            Gestione appuntamenti
                        </span>
                    </div>
                    <Button asChild variant="outline" className="gap-2">
                        <Link href={auth.user ? dashboard() : login()}>
                            {auth.user ? 'Apri dashboard' : 'Accedi'}
                            <ArrowRight className="size-4" />
                        </Link>
                    </Button>
                </header>

                <section className="relative mx-auto grid min-h-[calc(100vh-80px)] max-w-7xl items-center gap-12 px-5 pt-8 pb-16 md:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-16">
                    <div className="max-w-2xl">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-700/15 bg-teal-600/5 px-3 py-1.5 text-sm font-medium text-teal-800 dark:text-teal-300">
                            <span className="size-2 rounded-full bg-teal-500" />
                            Semplice per aziende e operatori
                        </div>
                        <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl lg:text-6xl">
                            Gli appuntamenti,
                            <span className="block text-primary">
                                senza complicazioni.
                            </span>
                        </h1>
                        <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground md:text-lg">
                            Un unico spazio per organizzare calendari, operatori
                            e orari di apertura. Ogni ruolo vede solo gli
                            strumenti che gli servono.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <Button
                                asChild
                                size="lg"
                                className="gap-2 rounded-xl px-6"
                            >
                                <Link href={auth.user ? dashboard() : login()}>
                                    {auth.user
                                        ? 'Vai alla dashboard'
                                        : 'Accedi al gestionale'}
                                    <ArrowRight className="size-4" />
                                </Link>
                            </Button>
                            <span className="text-sm text-muted-foreground">
                                Accesso riservato agli utenti autorizzati
                            </span>
                        </div>
                    </div>

                    <div className="relative mx-auto w-full max-w-xl">
                        <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-teal-500/20 to-sky-500/15 blur-2xl" />
                        <div className="relative rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-2xl shadow-teal-950/10 sm:p-7">
                            <div className="flex items-center justify-between border-b pb-5">
                                <div>
                                    <p className="text-sm text-muted-foreground">
                                        Panoramica
                                    </p>
                                    <h2 className="mt-1 text-xl font-semibold">
                                        La giornata, in ordine
                                    </h2>
                                </div>
                                <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <CalendarCheck2 className="size-5" />
                                </div>
                            </div>
                            <div className="space-y-3 py-5">
                                <div className="flex items-center gap-4 rounded-xl border bg-background p-4">
                                    <div className="flex size-10 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700 dark:text-teal-300">
                                        <Clock3 className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium">
                                            Orari sotto controllo
                                        </p>
                                        <p className="mt-0.5 text-sm text-muted-foreground">
                                            Disponibilità chiara per ogni
                                            giornata
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 rounded-xl border bg-background p-4">
                                    <div className="flex size-10 items-center justify-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-300">
                                        <UsersRound className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium">
                                            Ruoli semplici
                                        </p>
                                        <p className="mt-0.5 text-sm text-muted-foreground">
                                            Amministratori e operatori, ciascuno
                                            con il proprio accesso
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                                Le configurazioni della piattaforma restano in
                                mano al super admin.
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
