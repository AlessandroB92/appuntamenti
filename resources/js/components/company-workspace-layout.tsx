import type { ReactNode } from 'react';
import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Building2, ChevronDown } from 'lucide-react';

type Company = { id: number; name: string };
type Section =
    | 'overview'
    | 'configuration'
    | 'team'
    | 'hours'
    | 'calendar'
    | 'appearance';

type Props = {
    company: Company;
    companies: Company[];
    isSuperAdmin: boolean;
    activeSection: Section;
    children: ReactNode;
};

export function CompanyWorkspaceLayout({
    company,
    companies,
    isSuperAdmin,
    activeSection,
    children,
}: Props) {
    const root = `/admin/companies/${company.id}`;
    const sections: {
        key: Section;
        title: string;
        href: string;
        visible: boolean;
    }[] = [
        {
            key: 'overview',
            title: 'Panoramica',
            href: root,
            visible: isSuperAdmin,
        },
        {
            key: 'calendar',
            title: 'Calendario',
            href: root + '/calendar',
            visible: true,
        },
        {
            key: 'hours',
            title: 'Orari e disponibilità',
            href: root + '/hours',
            visible: true,
        },
        {
            key: 'configuration',
            title: 'Sedi e servizi',
            href: `${root}/configuration`,
            visible: isSuperAdmin,
        },
        {
            key: 'team',
            title: 'Operatori',
            href: `${root}/team`,
            visible: isSuperAdmin,
        },
        {
            key: 'appearance',
            title: 'Pagina pubblica',
            href: root + '/appearance',
            visible: isSuperAdmin,
        },
    ];

    function changeCompany(companyId: string) {
        if (!companyId) return;
        const path = `/admin/companies/${companyId}`;
        const target =
            activeSection === 'overview' ? path : path + '/' + activeSection;
        router.visit(target);
    }

    return (
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:gap-8 md:p-8">
            <section className="rounded-2xl border border-border/70 bg-card shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-5 p-5 md:p-6">
                    <div className="flex min-w-0 items-center gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:text-teal-300">
                            <Building2 className="size-6" />
                        </div>
                        <div className="min-w-0">
                            {isSuperAdmin ? (
                                <Link
                                    href="/admin/companies"
                                    className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                                >
                                    <ArrowLeft className="size-3.5" /> Tutte le
                                    aziende
                                </Link>
                            ) : (
                                <p className="mb-1 text-xs font-medium text-muted-foreground">
                                    Area aziendale
                                </p>
                            )}
                            <h1 className="truncate text-2xl font-semibold tracking-tight">
                                {company.name}
                            </h1>
                        </div>
                    </div>

                    {isSuperAdmin && companies.length > 1 && (
                        <div className="relative w-full max-w-xs">
                            <label
                                htmlFor="company-switcher"
                                className="mb-1.5 block text-xs font-medium text-muted-foreground"
                            >
                                Passa a un’altra azienda
                            </label>
                            <select
                                id="company-switcher"
                                value={company.id}
                                onChange={(event) =>
                                    changeCompany(event.target.value)
                                }
                                className="h-10 w-full appearance-none rounded-md border border-input bg-background px-3 pr-9 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            >
                                {companies.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-[34px] right-3 size-4 text-muted-foreground" />
                        </div>
                    )}
                </div>

                <nav
                    aria-label="Sezioni azienda"
                    className="flex gap-1 overflow-x-auto border-t px-3 py-2 md:px-5"
                >
                    {sections
                        .filter((section) => section.visible)
                        .map((section) => (
                            <Link
                                key={section.key}
                                href={section.href}
                                prefetch={
                                    activeSection !== section.key &&
                                    section.key !== 'calendar'
                                }
                                cacheFor="2s"
                                aria-current={
                                    activeSection === section.key
                                        ? 'page'
                                        : undefined
                                }
                                className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeSection === section.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                            >
                                {section.title}
                            </Link>
                        ))}
                </nav>
            </section>

            {children}
        </div>
    );
}
