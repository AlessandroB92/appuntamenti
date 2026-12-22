import {
    CompanyRegistryButton,
    type CompanyRegistryData,
} from '@/components/company-registry-form';
import { CopyBookingLink } from '@/components/copy-booking-link';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    Clock3,
    MapPin,
    UsersRound,
} from 'lucide-react';
import { CompanyWorkspaceLayout } from '@/components/company-workspace-layout';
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
    slug: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    is_active?: boolean;
};
type Props = {
    company: Company;
    companies: { id: number; name: string }[];
    isSuperAdmin: boolean;
    counts: { users: number; locations: number; services: number };
};

export default function CompanyHome({
    company,
    companies,
    isSuperAdmin,
    counts,
}: Props) {
    const path = '/prenota/' + company.slug;
    return (
        <>
            <Head title={company.name} />
            <CompanyWorkspaceLayout
                company={company}
                companies={companies}
                isSuperAdmin={isSuperAdmin}
                activeSection="overview"
            >
                {isSuperAdmin && (
                    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
                        <div>
                            <h2 className="font-semibold">
                                Anagrafica aziendale
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {company.vat_number
                                    ? 'P. IVA ' + company.vat_number
                                    : 'Partita IVA non inserita'}
                                {company.pec ? ' · ' + company.pec : ''}
                            </p>
                        </div>
                        <CompanyRegistryButton company={company} />
                    </section>
                )}
                {company.is_active && (
                    <section className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-5">
                        <div className="mr-auto">
                            <h2 className="font-semibold">
                                Prenotazioni online
                            </h2>
                            <p className="text-sm break-all text-muted-foreground">
                                {path}
                            </p>
                        </div>
                        <CopyBookingLink path={path} />
                        {isSuperAdmin && (
                            <Button asChild variant="outline">
                                <Link
                                    href={
                                        '/admin/companies/' +
                                        company.id +
                                        '/appearance'
                                    }
                                >
                                    Personalizza
                                </Link>
                            </Button>
                        )}
                        <Button asChild>
                            <a
                                href={path}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Apri modulo <ExternalLink />
                            </a>
                        </Button>
                    </section>
                )}
                <section>
                    <div className="mb-4">
                        <h2 className="text-lg font-semibold tracking-tight">
                            Panoramica azienda
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {isSuperAdmin
                                ? 'Gestisci configurazione e account di questa azienda da qui.'
                                : 'Qui troverai le attività e gli strumenti della tua azienda.'}
                        </p>
                    </div>

                    {isSuperAdmin ? (
                        <div className="grid gap-4 sm:grid-cols-3">
                            {[
                                {
                                    title: 'Account',
                                    value: counts.users,
                                    icon: UsersRound,
                                    tint: 'bg-sky-600/10 text-sky-700 dark:text-sky-300',
                                },
                                {
                                    title: 'Sedi',
                                    value: counts.locations,
                                    icon: MapPin,
                                    tint: 'bg-teal-600/10 text-teal-700 dark:text-teal-300',
                                },
                                {
                                    title: 'Servizi',
                                    value: counts.services,
                                    icon: Clock3,
                                    tint: 'bg-amber-600/10 text-amber-700 dark:text-amber-300',
                                },
                            ].map((item) => (
                                <Card
                                    key={item.title}
                                    className="border-border/70 shadow-sm"
                                >
                                    <CardContent className="flex items-center justify-between p-5">
                                        <div>
                                            <p className="text-sm font-medium text-muted-foreground">
                                                {item.title}
                                            </p>
                                            <p className="mt-2 text-3xl font-semibold tracking-tight">
                                                {item.value}
                                            </p>
                                        </div>
                                        <div
                                            className={`flex size-11 items-center justify-center rounded-xl ${item.tint}`}
                                        >
                                            <item.icon className="size-5" />
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <Card className="border-border/70 shadow-sm">
                            <CardContent className="flex items-center gap-4 p-5">
                                <div className="flex size-11 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:text-teal-300">
                                    <Building2 className="size-5" />
                                </div>
                                <div>
                                    <p className="font-medium">
                                        Area aziendale
                                    </p>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Da qui potrai gestire gli orari di
                                        apertura e gli appuntamenti.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </section>

                {isSuperAdmin ? (
                    <section>
                        <div className="mb-4">
                            <h2 className="text-lg font-semibold tracking-tight">
                                Sezioni azienda
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Tutte le configurazioni e gli account sono
                                raccolti qui.
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-2">
                            <WorkspaceLink
                                href={
                                    '/admin/companies/' +
                                    company.id +
                                    '/calendar'
                                }
                                icon={Clock3}
                                title="Calendario"
                                description="Consulta e gestisci gli appuntamenti degli operatori."
                            />
                            <WorkspaceLink
                                href={`/admin/companies/${company.id}/hours`}
                                icon={Clock3}
                                title="Orari e disponibilità"
                                description="Gestisci orari, chiusure e assenze."
                            />
                            <WorkspaceLink
                                href={`/admin/companies/${company.id}/configuration`}
                                icon={MapPin}
                                title="Sedi e servizi"
                                description="Aggiungi sedi e configura durata e disponibilità dei servizi."
                            />
                            <WorkspaceLink
                                href={`/admin/companies/${company.id}/team`}
                                icon={UsersRound}
                                title="Operatori"
                                description="Crea amministratori e operatori associati a questa azienda."
                            />
                        </div>
                    </section>
                ) : (
                    <section>
                        <h2 className="mb-4 text-lg font-semibold tracking-tight">
                            Gestione operativa
                        </h2>
                        <div className="grid gap-4 md:grid-cols-2">
                            <WorkspaceLink
                                href={`/admin/companies/${company.id}/hours`}
                                icon={Clock3}
                                title="Orari e disponibilità"
                                description="Gestisci orari, chiusure e assenze."
                            />
                            <WorkspaceLink
                                href={
                                    '/admin/companies/' +
                                    company.id +
                                    '/calendar'
                                }
                                icon={Clock3}
                                title="Calendario"
                                description="Consulta e gestisci gli appuntamenti degli operatori."
                            />
                        </div>
                    </section>
                )}
            </CompanyWorkspaceLayout>
        </>
    );
}

function WorkspaceLink({
    href,
    icon: Icon,
    title,
    description,
}: {
    href: string;
    icon: typeof MapPin;
    title: string;
    description: string;
}) {
    return (
        <Link
            href={href}
            prefetch
            cacheFor="2s"
            className="group rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
            <Card className="h-full border-border/70 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-md">
                <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="size-5" />
                    </div>
                    <ArrowRight className="mt-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </CardHeader>
                <CardContent>
                    <CardTitle className="text-base">{title}</CardTitle>
                    <CardDescription className="mt-2 leading-5">
                        {description}
                    </CardDescription>
                </CardContent>
            </Card>
        </Link>
    );
}

CompanyHome.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: dashboard() }],
};
