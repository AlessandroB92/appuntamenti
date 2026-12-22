import {
    CompanyRegistryButton,
    type CompanyRegistryData,
} from '@/components/company-registry-form';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Building2, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { dashboard } from '@/routes';

type Company = CompanyRegistryData & {
    id: number;
    name: string;
    slug: string;
    email: string | null;
    phone: string | null;
    is_active: boolean;
    users_count: number;
    locations_count: number;
    services_count: number;
};

type Props = {
    companies: Company[];
};

export default function Companies({ companies }: Props) {
    return (
        <>
            <Head title="Aziende" />
            <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-7 p-4 md:gap-8 md:p-8">
                <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm md:p-6">
                    <div className="flex items-center gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:text-teal-300">
                            <Building2 className="size-6" />
                        </div>
                        <div>
                            <Link
                                href={dashboard()}
                                className="text-xs font-medium text-muted-foreground hover:text-foreground"
                            >
                                Torna alla dashboard
                            </Link>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                                Aziende
                            </h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Apri un’azienda per gestire tutte le sue
                                impostazioni e attività.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="rounded-xl bg-muted/70 px-4 py-3 text-center">
                            <div className="text-2xl leading-none font-semibold">
                                {companies.length}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                aziende
                            </div>
                        </div>
                    </div>
                </section>

                <div className="grid items-start gap-6">
                    <Card className="border-border/70 shadow-sm">
                        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1.5">
                                <CardTitle>Aziende registrate</CardTitle>
                                <CardDescription>
                                    Ogni azienda raggruppa i suoi amministratori
                                    e operatori.
                                </CardDescription>
                            </div>
                            <div className="shrink-0 self-start sm:self-center">
                                <CompanyRegistryButton />
                            </div>
                        </CardHeader>
                        <CardContent>
                            {companies.length === 0 ? (
                                <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center">
                                    <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                        <Building2 className="size-5" />
                                    </div>
                                    <p className="font-medium">
                                        Nessuna azienda ancora
                                    </p>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Aggiungi la prima azienda dal pulsante
                                        in alto.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {companies.map((company) => (
                                        <article
                                            key={company.id}
                                            className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:text-teal-300">
                                                    <Building2 className="size-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="truncate font-medium">
                                                        {company.name}
                                                    </h3>
                                                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                        {company.email ||
                                                            company.phone ||
                                                            'Contatti non inseriti'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-3 pl-[52px] sm:pl-0">
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                                                    <UsersRound className="size-3.5" />
                                                    {company.users_count}{' '}
                                                    {company.users_count === 1
                                                        ? 'utente'
                                                        : 'utenti'}
                                                </span>
                                                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                                                    {company.locations_count}{' '}
                                                    sedi
                                                </span>
                                                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                                                    {company.services_count}{' '}
                                                    servizi
                                                </span>
                                                <span
                                                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${company.is_active ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}
                                                >
                                                    {company.is_active
                                                        ? 'Attiva'
                                                        : 'Disattivata'}
                                                </span>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                    className="gap-2"
                                                >
                                                    <Link
                                                        href={`/admin/companies/${company.id}`}
                                                        prefetch
                                                        cacheFor="2s"
                                                    >
                                                        Apri azienda{' '}
                                                        <ArrowRight className="size-3.5" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </main>
        </>
    );
}

Companies.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Aziende', href: '/admin/companies' },
    ],
};
