import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Clock3, MapPin, Pencil } from 'lucide-react';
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

type Company = { id: number; name: string };
type Location = {
    id: number;
    name: string;
    address: string | null;
    services_count: number;
};
type Service = {
    id: number;
    name: string;
    duration_minutes: number;
    description: string | null;
    is_active: boolean;
    location: { id: number; name: string };
};

type Props = {
    company: Company;
    companies: Company[];
    isSuperAdmin: boolean;
    locations: Location[];
    services: Service[];
};

function formatDuration(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    if (!hours) return `${minutes} min`;
    return remaining ? `${hours} h ${remaining} min` : `${hours} h`;
}

export default function Configuration({
    company,
    companies,
    isSuperAdmin,
    locations,
    services,
}: Props) {
    const locationForm = useForm({ name: '', address: '' });
    const serviceForm = useForm({
        name: '',
        location_id: '',
        duration_minutes: '30',
        description: '',
    });
    const [editing, setEditing] = useState<Service | null>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const draft = useRef(serviceForm.data);

    function createLocation(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        locationForm.post(`/admin/companies/${company.id}/locations`, {
            onSuccess: () => locationForm.reset(),
        });
    }

    function editService(service: Service) {
        if (!editing) draft.current = serviceForm.data;
        setEditing(service);
        serviceForm.clearErrors();
        serviceForm.setData({
            name: service.name,
            description: service.description ?? '',
            location_id: String(service.location.id),
            duration_minutes: String(service.duration_minutes),
        });
        formRef.current?.scrollIntoView({ block: 'center' });
        document.getElementById('service-name')?.focus({ preventScroll: true });
    }

    function cancelEdit() {
        setEditing(null);
        serviceForm.clearErrors();
        serviceForm.setData(draft.current);
    }

    function saveService(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const url = `/admin/companies/${company.id}/services`;
        if (editing) {
            serviceForm.put(`${url}/${editing.id}`, {
                preserveScroll: true,
                onSuccess: cancelEdit,
            });
        } else {
            serviceForm.post(url, {
                preserveScroll: true,
                onSuccess: () => serviceForm.reset('name', 'description'),
            });
        }
    }

    return (
        <>
            <Head title={`${company.name} · Sedi e servizi`} />
            <CompanyWorkspaceLayout
                company={company}
                companies={companies}
                isSuperAdmin={isSuperAdmin}
                activeSection="configuration"
            >
                <div className="flex items-center gap-3 rounded-xl border border-teal-700/10 bg-teal-600/5 px-4 py-3">
                    <p className="text-sm">
                        Configura le sedi e i servizi prenotabili di{' '}
                        <strong>{company.name}</strong>.
                    </p>
                </div>

                <div className="grid items-start gap-6 xl:grid-cols-2">
                    <Card className="border-border/70 shadow-sm">
                        <CardHeader>
                            <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:text-teal-300">
                                <MapPin className="size-5" />
                            </div>
                            <CardTitle>Sedi</CardTitle>
                            <CardDescription>
                                Aggiungi i luoghi in cui l’azienda riceve i
                                clienti.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <form
                                onSubmit={createLocation}
                                className="grid gap-3 rounded-xl bg-muted/40 p-4"
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="location-name">
                                        Nome sede
                                    </Label>
                                    <Input
                                        id="location-name"
                                        value={locationForm.data.name}
                                        onChange={(event) =>
                                            locationForm.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        required
                                        maxLength={150}
                                        placeholder="Es. Sede centrale"
                                    />
                                    <InputError
                                        message={locationForm.errors.name}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="location-address">
                                        Indirizzo{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (facoltativo)
                                        </span>
                                    </Label>
                                    <Input
                                        id="location-address"
                                        value={locationForm.data.address}
                                        onChange={(event) =>
                                            locationForm.setData(
                                                'address',
                                                event.target.value,
                                            )
                                        }
                                        maxLength={255}
                                        placeholder="Via e numero civico"
                                    />
                                    <InputError
                                        message={locationForm.errors.address}
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    disabled={locationForm.processing}
                                >
                                    {locationForm.processing
                                        ? 'Salvataggio…'
                                        : 'Aggiungi sede'}
                                </Button>
                            </form>

                            {locations.length === 0 ? (
                                <p className="rounded-lg border border-dashed px-4 py-7 text-center text-sm text-muted-foreground">
                                    Nessuna sede ancora. Aggiungine una per
                                    poter inserire i servizi.
                                </p>
                            ) : (
                                <div className="divide-y">
                                    {locations.map((location) => (
                                        <div
                                            key={location.id}
                                            className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                                    <MapPin className="size-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium">
                                                        {location.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {location.address ||
                                                            'Indirizzo non inserito'}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                                                {location.services_count}{' '}
                                                {location.services_count === 1
                                                    ? 'servizio'
                                                    : 'servizi'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-border/70 shadow-sm">
                        <CardHeader>
                            <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-sky-600/10 text-sky-700 dark:text-sky-300">
                                <Clock3 className="size-5" />
                            </div>
                            <CardTitle>Servizi e durata</CardTitle>
                            <CardDescription>
                                La durata determina quanto tempo riservare nel
                                calendario.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {locations.length > 0 ? (
                                <form
                                    ref={formRef}
                                    onSubmit={saveService}
                                    className="grid gap-3 rounded-xl bg-muted/40 p-4"
                                >
                                    {editing && (
                                        <div
                                            role="status"
                                            className="text-sm font-semibold text-primary"
                                        >
                                            Modifica servizio · {editing.name} (
                                            {editing.location.name})
                                            <p className="mt-1 text-xs font-normal text-muted-foreground">
                                                Gli operatori assegnati restano
                                                associati anche se cambi sede.
                                            </p>
                                        </div>
                                    )}
                                    <div className="grid gap-2">
                                        <Label htmlFor="service-name">
                                            Nome servizio
                                        </Label>
                                        <Input
                                            id="service-name"
                                            value={serviceForm.data.name}
                                            onChange={(event) =>
                                                serviceForm.setData(
                                                    'name',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                            maxLength={150}
                                            placeholder="Es. Consulenza"
                                        />
                                        <InputError
                                            message={serviceForm.errors.name}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="service-description">
                                            Descrizione pubblica (facoltativa)
                                        </Label>
                                        <textarea
                                            id="service-description"
                                            rows={3}
                                            maxLength={240}
                                            className="rounded-md border bg-background p-3 text-sm"
                                            value={serviceForm.data.description}
                                            onChange={(event) =>
                                                serviceForm.setData(
                                                    'description',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Cosa comprende il servizio?"
                                        />
                                        <InputError
                                            message={
                                                serviceForm.errors.description
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="service-location">
                                            Sede
                                        </Label>
                                        <select
                                            id="service-location"
                                            value={serviceForm.data.location_id}
                                            onChange={(event) =>
                                                serviceForm.setData(
                                                    'location_id',
                                                    event.target.value,
                                                )
                                            }
                                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                            required
                                        >
                                            <option value="">
                                                Seleziona una sede
                                            </option>
                                            {locations.map((location) => (
                                                <option
                                                    key={location.id}
                                                    value={location.id}
                                                >
                                                    {location.name}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            message={
                                                serviceForm.errors.location_id
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="service-duration">
                                            Durata (minuti)
                                        </Label>
                                        <Input
                                            id="service-duration"
                                            type="number"
                                            min={5}
                                            max={480}
                                            step={5}
                                            value={
                                                serviceForm.data
                                                    .duration_minutes
                                            }
                                            onChange={(event) =>
                                                serviceForm.setData(
                                                    'duration_minutes',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />
                                        <InputError
                                            message={
                                                serviceForm.errors
                                                    .duration_minutes
                                            }
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {editing && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={
                                                    serviceForm.processing
                                                }
                                                onClick={cancelEdit}
                                            >
                                                Annulla
                                            </Button>
                                        )}
                                        <Button
                                            className="flex-1"
                                            type="submit"
                                            disabled={serviceForm.processing}
                                        >
                                            {serviceForm.processing
                                                ? 'Salvataggio…'
                                                : editing
                                                  ? 'Salva modifiche'
                                                  : 'Aggiungi servizio'}
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <p className="rounded-lg border border-dashed px-4 py-7 text-center text-sm text-muted-foreground">
                                    Crea prima una sede: potrai poi collegarle i
                                    servizi.
                                </p>
                            )}

                            {services.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Nessun servizio configurato per questa
                                    azienda.
                                </p>
                            ) : (
                                <div className="divide-y">
                                    {services.map((service) => (
                                        <div
                                            key={service.id}
                                            className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">
                                                    {service.name}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {service.location.name}
                                                </p>
                                            </div>
                                            <span className="ml-auto shrink-0 rounded-full bg-sky-600/10 px-2.5 py-1 text-xs font-medium text-sky-800 dark:text-sky-300">
                                                {formatDuration(
                                                    service.duration_minutes,
                                                )}
                                            </span>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={
                                                    serviceForm.processing ||
                                                    editing !== null
                                                }
                                                aria-label={`Modifica ${service.name} presso ${service.location.name}`}
                                                onClick={() =>
                                                    editService(service)
                                                }
                                            >
                                                <Pencil />{' '}
                                                {editing?.id === service.id
                                                    ? 'In modifica'
                                                    : 'Modifica'}
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </CompanyWorkspaceLayout>
        </>
    );
}

Configuration.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Aziende', href: '/admin/companies' },
        { title: 'Sedi e servizi', href: '/admin/companies' },
    ],
};
