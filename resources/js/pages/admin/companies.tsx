import type { FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, Building2, UsersRound } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';

type Company = {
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
    const form = useForm({ name: '', email: '', phone: '' });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post('/admin/companies', { onSuccess: () => form.reset() });
    }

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

                <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
                    <Card className="border-border/70 shadow-sm">
                        <CardHeader>
                            <CardTitle>Aziende registrate</CardTitle>
                            <CardDescription>
                                Ogni azienda raggruppa i suoi amministratori e
                                operatori.
                            </CardDescription>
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
                                        Aggiungi la prima azienda dal modulo qui
                                        accanto.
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

                    <Card className="border-border/70 shadow-sm xl:sticky xl:top-6">
                        <CardHeader>
                            <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <Building2 className="size-5" />
                            </div>
                            <CardTitle>Nuova azienda</CardTitle>
                            <CardDescription>
                                Inserisci il nome; email e telefono sono
                                facoltativi.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={submit}
                                className="flex flex-col gap-4"
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Nome azienda</Label>
                                    <Input
                                        id="name"
                                        value={form.data.name}
                                        onChange={(event) =>
                                            form.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        required
                                        maxLength={150}
                                        autoComplete="organization"
                                        placeholder="Es. Studio Rossi"
                                    />
                                    <InputError message={form.errors.name} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="email">
                                        Email aziendale
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(event) =>
                                            form.setData(
                                                'email',
                                                event.target.value,
                                            )
                                        }
                                        maxLength={255}
                                        autoComplete="email"
                                        placeholder="info@azienda.it"
                                    />
                                    <InputError message={form.errors.email} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="phone">Telefono</Label>
                                    <Input
                                        id="phone"
                                        type="tel"
                                        value={form.data.phone}
                                        onChange={(event) =>
                                            form.setData(
                                                'phone',
                                                event.target.value,
                                            )
                                        }
                                        maxLength={40}
                                        autoComplete="tel"
                                        placeholder="Numero di telefono"
                                    />
                                    <InputError message={form.errors.phone} />
                                </div>

                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="mt-1 gap-2"
                                >
                                    {form.processing
                                        ? 'Salvataggio…'
                                        : 'Crea azienda'}
                                    {!form.processing && (
                                        <ArrowRight className="size-4" />
                                    )}
                                </Button>
                            </form>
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
