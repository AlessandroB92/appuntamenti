import { Head, Link, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Clock3,
    Pencil,
    RotateCcw,
    Trash2,
    Search,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';

type Company = { id: number; name: string };
type Profile = {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    deleted_at: string | null;
    role: 'company_admin' | 'operator';
    company: Company | null;
};
type Props = {
    profiles: {
        data: Profile[];
        total: number;
        current_page: number;
        last_page: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    companies: Company[];
    filters: { q: string; company: string; role: string; status: string };

    warning?: string;
};
const roles = { company_admin: 'Amministratore', operator: 'Operatore' };
const selectStyle =
    'h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm';

function EditProfile({
    profile,
    close,
}: {
    profile: Profile;
    close: () => void;
}) {
    const form = useForm({ name: profile.name, email: profile.email });
    const changedEmail = form.data.email.trim().toLowerCase() !== profile.email;
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Modifica profilo</DialogTitle>
                    <DialogDescription>
                        {profile.company?.name ?? 'Senza azienda'} ·{' '}
                        {roles[profile.role]}
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.patch('/admin/users/' + profile.id, {
                            preserveScroll: true,
                            onSuccess: close,
                        });
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor="profile-name">Nome e cognome</Label>
                        <Input
                            id="profile-name"
                            required
                            maxLength={255}
                            autoComplete="off"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="profile-email">Email di accesso</Label>
                        <Input
                            id="profile-email"
                            type="email"
                            required
                            maxLength={255}
                            autoComplete="off"
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />
                        <InputError message={form.errors.email} />
                        {changedEmail && (
                            <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                                Al salvataggio invieremo un link di verifica al
                                nuovo indirizzo. L’utente dovrà accedere con la
                                nuova email per confermarla.
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={close}
                            disabled={form.processing}
                        >
                            Annulla
                        </Button>
                        <Button
                            type="submit"
                            disabled={!form.isDirty || form.processing}
                        >
                            {form.processing
                                ? 'Salvataggio…'
                                : 'Salva modifiche'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default function Profiles({
    profiles,
    companies,
    filters,
    warning,
}: Props) {
    const [selected, setSelected] = useState<Profile | null>(null);
    const search = useForm(filters);
    const [archive, setArchive] = useState<Profile | null>(null);
    const action = useForm<{ archive?: string }>({});
    return (
        <>
            <Head title="Utenti" />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-8">
                <header className="flex items-center gap-4">
                    <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                        <UsersRound />
                    </div>
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Utenti
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Gestisci i profili degli amministratori e degli
                            operatori di tutte le aziende.
                        </p>
                    </div>
                </header>
                {warning && (
                    <p
                        role="alert"
                        className="rounded-xl bg-amber-500/10 p-4 text-sm font-medium text-amber-900 dark:text-amber-200"
                    >
                        {warning}
                    </p>
                )}
                <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <form
                        className="flex flex-wrap items-center gap-3 border-b p-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            search.get('/admin/users', {
                                preserveState: false,
                            });
                        }}
                    >
                        <Input
                            className="h-10 min-w-48 flex-1"
                            type="search"
                            aria-label="Cerca per nome o email"
                            placeholder="Cerca per nome o email"
                            maxLength={255}
                            value={search.data.q}
                            onChange={(event) =>
                                search.setData('q', event.target.value)
                            }
                        />
                        <select
                            aria-label="Azienda"
                            className={selectStyle + ' max-w-full'}
                            value={search.data.company}
                            onChange={(event) =>
                                search.setData('company', event.target.value)
                            }
                        >
                            <option value="">Tutte le aziende</option>
                            {companies.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Ruolo"
                            className={selectStyle}
                            value={search.data.role}
                            onChange={(event) =>
                                search.setData('role', event.target.value)
                            }
                        >
                            <option value="">Tutti i ruoli</option>
                            <option value="company_admin">
                                Amministratori
                            </option>
                            <option value="operator">Operatori</option>
                        </select>
                        <select
                            aria-label="Stato"
                            className={selectStyle}
                            value={search.data.status}
                            onChange={(event) =>
                                search.setData('status', event.target.value)
                            }
                        >
                            <option value="active">Utenti attivi</option>
                            <option value="deleted">Utenti eliminati</option>
                        </select>
                        <Button type="submit" disabled={search.processing}>
                            <Search /> Cerca
                        </Button>
                        <Button asChild variant="ghost">
                            <Link href="/admin/users">Azzera</Link>
                        </Button>
                    </form>
                    <div className="flex justify-between bg-muted/40 px-5 py-3 text-sm font-medium">
                        <span>
                            {profiles.total}{' '}
                            {profiles.total === 1 ? 'profilo' : 'profili'}
                        </span>
                        {profiles.last_page > 1 && (
                            <span>
                                Pagina {profiles.current_page} di{' '}
                                {profiles.last_page}
                            </span>
                        )}
                    </div>
                    <ul className="divide-y">
                        {profiles.data.map((user) => (
                            <li
                                key={user.id}
                                className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-muted/20"
                            >
                                <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
                                        {user.name
                                            .split(/\s+/)
                                            .slice(0, 2)
                                            .map((s) => s[0])
                                            .join('')
                                            .toUpperCase()}
                                    </span>
                                    <div className="min-w-0 break-words">
                                        <p className="font-semibold">
                                            {user.name}
                                        </p>
                                        <p className="text-sm break-all text-muted-foreground">
                                            {user.email}
                                        </p>
                                    </div>
                                </div>
                                <div className="min-w-0 flex-1 basis-40 text-sm break-words">
                                    <p className="font-medium">
                                        {user.company?.name ?? 'Senza azienda'}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {roles[user.role]}
                                    </p>
                                </div>
                                <span className="flex w-36 items-center gap-2 text-sm text-muted-foreground">
                                    {user.email_verified_at ? (
                                        <>
                                            <CheckCircle2 className="size-4 text-primary" />{' '}
                                            Email verificata
                                        </>
                                    ) : (
                                        <>
                                            <Clock3 className="size-4 text-amber-600" />{' '}
                                            Da verificare
                                        </>
                                    )}
                                </span>
                                <div className="flex gap-2">
                                    {!user.deleted_at && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setSelected(user)}
                                        >
                                            <Pencil /> Modifica
                                        </Button>
                                    )}
                                    <Button
                                        variant={
                                            user.deleted_at
                                                ? 'outline'
                                                : 'destructive'
                                        }
                                        size="sm"
                                        onClick={() => {
                                            action.clearErrors();
                                            setArchive(user);
                                        }}
                                    >
                                        {user.deleted_at ? (
                                            <>
                                                <RotateCcw /> Ripristina
                                            </>
                                        ) : (
                                            <>
                                                <Trash2 /> Elimina
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                    {!profiles.data.length && (
                        <div className="p-8 text-center text-sm text-muted-foreground">
                            Nessun utente trovato.{' '}
                            <Link className="underline" href="/admin/users">
                                Mostra tutti
                            </Link>
                        </div>
                    )}
                    {(profiles.prev_page_url || profiles.next_page_url) && (
                        <nav
                            aria-label="Pagine utenti"
                            className="flex gap-3 border-t p-4"
                        >
                            {profiles.prev_page_url && (
                                <Button asChild variant="outline">
                                    <Link href={profiles.prev_page_url}>
                                        Precedente
                                    </Link>
                                </Button>
                            )}
                            {profiles.next_page_url && (
                                <Button
                                    asChild
                                    variant="outline"
                                    className="ml-auto"
                                >
                                    <Link href={profiles.next_page_url}>
                                        Successiva
                                    </Link>
                                </Button>
                            )}
                        </nav>
                    )}
                </section>
                {archive && (
                    <Dialog
                        open
                        onOpenChange={(open) => {
                            if (!open && !action.processing) setArchive(null);
                        }}
                    >
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>
                                    {archive.deleted_at
                                        ? 'Ripristina utente'
                                        : 'Elimina utente'}
                                </DialogTitle>
                                <DialogDescription>
                                    {archive.deleted_at
                                        ? 'L’utente potrà nuovamente accedere con le proprie credenziali.'
                                        : 'L’accesso verrà revocato. Lo storico e le assegnazioni saranno conservati e potrai ripristinare il profilo.'}
                                </DialogDescription>
                            </DialogHeader>
                            <p className="text-sm font-medium">
                                {archive.name} · {archive.email}
                            </p>
                            <InputError message={action.errors.archive} />
                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    disabled={action.processing}
                                    onClick={() => setArchive(null)}
                                >
                                    Annulla
                                </Button>
                                <Button
                                    variant={
                                        archive.deleted_at
                                            ? 'default'
                                            : 'destructive'
                                    }
                                    disabled={action.processing}
                                    onClick={() => {
                                        const path =
                                            '/admin/users/' + archive.id;
                                        const options = {
                                            preserveScroll: true,
                                            onSuccess: () => setArchive(null),
                                        };
                                        if (archive.deleted_at)
                                            action.patch(
                                                path + '/restore',
                                                options,
                                            );
                                        else action.delete(path, options);
                                    }}
                                >
                                    {archive.deleted_at
                                        ? 'Ripristina'
                                        : 'Elimina utente'}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
                {selected && (
                    <EditProfile
                        profile={selected}
                        close={() => setSelected(null)}
                    />
                )}
            </main>
        </>
    );
}

Profiles.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Utenti', href: '/admin/users' },
    ],
};
