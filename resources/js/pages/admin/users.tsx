import type { FormEvent } from 'react';
import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { UserRound, UsersRound } from 'lucide-react';
import { CompanyWorkspaceLayout } from '@/components/company-workspace-layout';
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

type Role = 'company_admin' | 'operator';
type DisplayRole = Role | 'super_admin';
type Company = { id: number; name: string };
type User = {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    role: DisplayRole;
    services: { id: number }[];
};

type Props = {
    company: Company;
    companies: Company[];
    isSuperAdmin: boolean;
    users: User[];
    locations: Location[];
};

const roleLabels: Record<DisplayRole, string> = {
    super_admin: 'Super admin',
    company_admin: 'Amministratore',
    operator: 'Operatore',
};

type Location = Company & {
    services: { id: number; name: string; duration_minutes: number }[];
};

function ServicePicker({
    locations,
    selected,
    onChange,
    errors,
    companyId,
}: {
    locations: Location[];
    selected: number[];
    onChange: (ids: number[]) => void;
    errors: Record<string, string | undefined>;
    companyId: number;
}) {
    const groups = locations.filter((location) => location.services.length);
    const error = Object.entries(errors).find(([key]) =>
        key.startsWith('service_ids'),
    )?.[1];

    return (
        <fieldset className="min-w-0 space-y-3">
            <legend className="text-sm font-medium">
                Servizi assegnati ({selected.length})
            </legend>
            {!groups.length && (
                <p className="text-sm text-muted-foreground">
                    Nessun servizio attivo.{' '}
                    <Link
                        className="text-primary underline"
                        href={`/admin/companies/${companyId}/configuration`}
                    >
                        Vai a Sedi e servizi
                    </Link>
                </p>
            )}
            {groups.map((location) => (
                <fieldset
                    key={location.id}
                    className="rounded-xl border px-3 py-1"
                >
                    <legend className="px-1 text-xs font-semibold text-muted-foreground">
                        {location.name}
                    </legend>
                    {location.services.map((service) => (
                        <label
                            key={service.id}
                            className="flex cursor-pointer items-center gap-3 py-2 text-sm"
                        >
                            <input
                                type="checkbox"
                                className="size-4 shrink-0 accent-primary"
                                checked={selected.includes(service.id)}
                                onChange={(event) =>
                                    onChange(
                                        event.target.checked
                                            ? [...selected, service.id]
                                            : selected.filter(
                                                  (id) => id !== service.id,
                                              ),
                                    )
                                }
                            />
                            <span className="flex-1 break-words">
                                {service.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {service.duration_minutes} min
                            </span>
                        </label>
                    ))}
                </fieldset>
            ))}
            <InputError message={error} />
        </fieldset>
    );
}

function Person({
    user,
    companyId,
    locations,
}: {
    user: User;
    companyId: number;
    locations: Location[];
}) {
    const [editing, setEditing] = useState(false);
    const form = useForm({
        service_ids: user.services.map((service) => service.id),
    });
    const count = user.services.length;
    return (
        <article className="space-y-4 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-sm">
                    <h3 className="font-semibold">{user.name}</h3>
                    <p className="break-all text-muted-foreground">
                        {user.email}
                    </p>
                    <p className="mt-1 text-xs text-primary">
                        {roleLabels[user.role]}
                        {!user.email_verified_at && ' · Email da verificare'}
                    </p>
                </div>
                {user.role === 'operator' && !editing && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditing(true)}
                        aria-label={'Gestisci servizi di ' + user.name}
                    >
                        {count === 0
                            ? 'Assegna servizi'
                            : count === 1
                              ? '1 servizio · Modifica'
                              : count + ' servizi · Modifica'}
                    </Button>
                )}
            </div>
            {editing && (
                <form
                    className="space-y-4 rounded-xl bg-muted/40 p-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.put(
                            `/admin/companies/${companyId}/team/${user.id}/services`,
                            {
                                preserveScroll: true,
                                onSuccess: () => setEditing(false),
                            },
                        );
                    }}
                >
                    <fieldset disabled={form.processing}>
                        <ServicePicker
                            companyId={companyId}
                            locations={locations}
                            selected={form.data.service_ids}
                            onChange={(ids) => form.setData('service_ids', ids)}
                            errors={form.errors}
                        />
                    </fieldset>
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={() => {
                                form.resetAndClearErrors();
                                setEditing(false);
                            }}
                        >
                            Annulla
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing || !form.isDirty}
                        >
                            {form.processing ? 'Salvataggio…' : 'Salva servizi'}
                        </Button>
                    </div>
                </form>
            )}
        </article>
    );
}

export default function Users({
    company,
    companies,
    isSuperAdmin,
    users,
    locations,
}: Props) {
    const form = useForm({
        name: '',
        email: '',
        role: 'operator' as Role,
        service_ids: [] as number[],
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(`/admin/companies/${company.id}/team`, {
            onSuccess: () => form.reset(),
        });
    }

    return (
        <>
            <Head title={`${company.name} · Operatori`} />
            <CompanyWorkspaceLayout
                company={company}
                companies={companies}
                isSuperAdmin={isSuperAdmin}
                activeSection="team"
            >
                <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-sky-600/10 text-sky-700 dark:text-sky-300">
                            <UsersRound className="size-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold">
                                Operatori e accessi
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Account appartenenti a {company.name}.
                            </p>
                        </div>
                    </div>
                    <div className="rounded-xl bg-muted/70 px-4 py-3 text-center">
                        <div className="text-2xl leading-none font-semibold">
                            {users.length}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                            account
                        </div>
                    </div>
                </section>

                <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
                    <Card className="border-border/70 shadow-sm">
                        <CardHeader>
                            <CardTitle>Persone dell’azienda</CardTitle>
                            <CardDescription>
                                Gli account sono associati solo a questa
                                azienda.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {users.length === 0 ? (
                                <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center">
                                    <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                        <UserRound className="size-5" />
                                    </div>
                                    <p className="font-medium">
                                        Nessun account aziendale
                                    </p>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Crea un amministratore o un operatore
                                        dal modulo qui accanto.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {users.map((user) => (
                                        <Person
                                            key={
                                                user.id +
                                                ':' +
                                                user.services
                                                    .map((s) => s.id)
                                                    .join(',')
                                            }
                                            user={user}
                                            companyId={company.id}
                                            locations={locations}
                                        />
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-border/70 shadow-sm xl:sticky xl:top-6">
                        <CardHeader>
                            <CardTitle>Nuovo account</CardTitle>
                            <CardDescription>
                                L’account sarà subito attivo e associato a{' '}
                                {company.name}.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={submit}
                                className="flex flex-col gap-4"
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Nome e cognome</Label>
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
                                        maxLength={255}
                                        autoComplete="name"
                                    />
                                    <InputError message={form.errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="email">Email</Label>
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
                                        required
                                        maxLength={255}
                                        autoComplete="email"
                                    />
                                    <InputError message={form.errors.email} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="role">Ruolo</Label>
                                    <select
                                        id="role"
                                        value={form.data.role}
                                        onChange={(event) =>
                                            form.setData(
                                                'role',
                                                event.target.value as Role,
                                            )
                                        }
                                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        required
                                    >
                                        <option value="operator">
                                            Operatore
                                        </option>
                                        <option value="company_admin">
                                            Amministratore azienda
                                        </option>
                                    </select>
                                    <p className="text-xs leading-5 text-muted-foreground">
                                        L’amministratore gestisce orari e
                                        appuntamenti dell’azienda; l’operatore
                                        il proprio calendario.
                                    </p>
                                    <InputError message={form.errors.role} />
                                </div>
                                {form.data.role === 'operator' && (
                                    <ServicePicker
                                        companyId={company.id}
                                        locations={locations}
                                        selected={form.data.service_ids}
                                        onChange={(ids) =>
                                            form.setData('service_ids', ids)
                                        }
                                        errors={form.errors}
                                    />
                                )}
                                <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                                    La persona riceverà un link personale via
                                    email per scegliere la password e confermare
                                    il proprio indirizzo.
                                </p>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Creazione…'
                                        : 'Crea account'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </CompanyWorkspaceLayout>
        </>
    );
}

Users.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Aziende', href: '/admin/companies' },
        { title: 'Operatori', href: '/admin/companies' },
    ],
};
