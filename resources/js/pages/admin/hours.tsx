import { ConfirmAction } from '@/components/confirm-action';
import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import {
    AvailabilityPanel,
    type AvailabilityProps,
} from '@/components/availability-panel';
import { Clock3, Copy, Plus, X } from 'lucide-react';
import { CompanyWorkspaceLayout } from '@/components/company-workspace-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dashboard } from '@/routes';

type Slot = { start: string; end: string };
type Company = { id: number; name: string };
type Props = AvailabilityProps & {
    company: Company;
    companies: Company[];
    isSuperAdmin: boolean;
    week: Slot[][];
};

const days = [
    'Lunedì',
    'Martedì',
    'Mercoledì',
    'Giovedì',
    'Venerdì',
    'Sabato',
    'Domenica',
];

export default function Hours(props: Props) {
    return <HoursEditor key={props.company.id} {...props} />;
}

function HoursEditor({
    company,
    companies,
    isSuperAdmin,
    week,
    ...availability
}: Props) {
    const [tab, setTab] = useState(availability.personal ? 2 : 0);
    const form = useForm({ week });
    const errors: Record<string, string | undefined> = form.errors;

    function changeDay(index: number, slots: Slot[]) {
        form.clearErrors();
        form.setData(
            'week',
            form.data.week.map((day, i) => (i === index ? slots : day)),
        );
    }

    function copyMonday() {
        const [monday] = form.data.week;
        form.clearErrors();
        form.setData(
            'week',
            form.data.week.map((day, i) =>
                i < 5 ? monday.map((slot) => ({ ...slot })) : day,
            ),
        );
    }

    return (
        <CompanyWorkspaceLayout
            company={company}
            companies={companies}
            isSuperAdmin={isSuperAdmin}
            activeSection="hours"
        >
            <Head title={company.name + ' · Orari e disponibilità'} />
            <div className="flex flex-wrap gap-2">
                {[
                    'Orari settimanali',
                    'Chiusure aziendali',
                    availability.personal
                        ? 'Le mie assenze'
                        : 'Assenze operatori',
                ].map(
                    (title, i) =>
                        (!availability.personal || i === 2) && (
                            <Button
                                key={i}
                                aria-pressed={tab === i}
                                variant={tab === i ? 'default' : 'outline'}
                                onClick={() => setTab(i)}
                            >
                                {title}
                            </Button>
                        ),
                )}
            </div>
            {tab !== 0 ? (
                <AvailabilityPanel
                    key={tab}
                    {...availability}
                    companyId={company.id}
                    absence={tab === 2}
                />
            ) : (
                <form
                    className="rounded-2xl border bg-card shadow-sm"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.put('/admin/companies/' + company.id + '/hours', {
                            preserveScroll: true,
                        });
                    }}
                >
                    <header className="flex flex-wrap items-center justify-between gap-4 border-b p-5 md:p-6">
                        <div>
                            <h2 className="flex items-center gap-2 text-lg font-semibold">
                                <Clock3 className="size-5 text-primary" /> Orari
                                settimanali
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                La settimana si ripete in tutte le sedi. Per la
                                pausa pranzo aggiungi una seconda fascia.
                            </p>
                        </div>
                        <ConfirmAction
                            destructive={false}
                            trigger={
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={
                                        !form.data.week[0].length ||
                                        form.processing
                                    }
                                >
                                    <Copy /> Copia lunedì fino a venerdì
                                </Button>
                            }
                            title="Copiare gli orari di lunedì?"
                            description="Le fasce da martedì a venerdì verranno sostituite. Potrai controllarle prima di salvare."
                            confirmLabel="Copia orari"
                            onConfirm={(finish) => {
                                copyMonday();
                                finish();
                            }}
                        />
                    </header>
                    <fieldset
                        disabled={form.processing}
                        className="min-w-0 divide-y px-5 md:px-6"
                    >
                        {form.data.week.map((slots, i) => {
                            const day = days[i];
                            const open = slots.length > 0;
                            const error = Object.entries(errors).find(
                                ([key]) =>
                                    key === 'week.' + i ||
                                    key.startsWith('week.' + i + '.'),
                            )?.[1];
                            return (
                                <div
                                    key={day}
                                    className="grid items-start gap-3 py-4 lg:grid-cols-[12rem_1fr]"
                                >
                                    <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium">
                                        <input
                                            type="checkbox"
                                            className="size-4 accent-primary"
                                            checked={open}
                                            onChange={() =>
                                                changeDay(
                                                    i,
                                                    open
                                                        ? []
                                                        : [
                                                              {
                                                                  start: '09:00',
                                                                  end: '18:00',
                                                              },
                                                          ],
                                                )
                                            }
                                        />
                                        {day}
                                        {!open && (
                                            <span className="text-xs font-normal text-muted-foreground">
                                                Chiuso
                                            </span>
                                        )}
                                    </label>
                                    {open && (
                                        <div className="space-y-2">
                                            {slots.map((slot, j) => (
                                                <div
                                                    key={j}
                                                    className="flex flex-wrap items-center gap-2"
                                                >
                                                    {(
                                                        [
                                                            'start',
                                                            'end',
                                                        ] as const
                                                    ).map((field) => (
                                                        <label
                                                            key={field}
                                                            className="flex items-center gap-2 text-xs text-muted-foreground"
                                                        >
                                                            {field === 'start'
                                                                ? 'Dalle'
                                                                : 'alle'}
                                                            <Input
                                                                type="time"
                                                                required
                                                                className="w-28 text-foreground"
                                                                aria-label={
                                                                    day +
                                                                    ' fascia ' +
                                                                    (j + 1) +
                                                                    (field ===
                                                                    'start'
                                                                        ? ' apertura'
                                                                        : ' chiusura')
                                                                }
                                                                value={
                                                                    slot[field]
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    changeDay(
                                                                        i,
                                                                        slots.map(
                                                                            (
                                                                                s,
                                                                                k,
                                                                            ) =>
                                                                                k ===
                                                                                j
                                                                                    ? {
                                                                                          ...s,
                                                                                          [field]:
                                                                                              event
                                                                                                  .target
                                                                                                  .value,
                                                                                      }
                                                                                    : s,
                                                                        ),
                                                                    )
                                                                }
                                                            />
                                                        </label>
                                                    ))}
                                                    {slots.length > 1 && (
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            aria-label={
                                                                'Rimuovi fascia ' +
                                                                (j + 1) +
                                                                ' di ' +
                                                                day
                                                            }
                                                            onClick={() =>
                                                                changeDay(
                                                                    i,
                                                                    slots.filter(
                                                                        (
                                                                            _,
                                                                            k,
                                                                        ) =>
                                                                            k !==
                                                                            j,
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            <X />
                                                        </Button>
                                                    )}
                                                    {j === slots.length - 1 && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-primary"
                                                            onClick={() =>
                                                                changeDay(i, [
                                                                    ...slots,
                                                                    {
                                                                        start: '',
                                                                        end: '',
                                                                    },
                                                                ])
                                                            }
                                                        >
                                                            <Plus /> Aggiungi
                                                            fascia
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                            {error && (
                                                <p
                                                    role="alert"
                                                    className="text-sm text-destructive"
                                                >
                                                    {error}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </fieldset>
                    <footer className="flex flex-wrap items-center justify-end gap-3 rounded-b-2xl border-t bg-muted/30 p-5">
                        <span
                            role="status"
                            className="mr-auto text-sm text-muted-foreground"
                        >
                            {errors.week ||
                                (form.isDirty ? 'Modifiche da salvare' : null)}
                        </span>
                        {form.isDirty && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => {
                                    form.reset();
                                    form.clearErrors();
                                }}
                            >
                                Annulla
                            </Button>
                        )}
                        <Button disabled={form.processing || !form.isDirty}>
                            {form.processing ? 'Salvataggio…' : 'Salva orari'}
                        </Button>
                    </footer>
                </form>
            )}
        </CompanyWorkspaceLayout>
    );
}

Hours.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Orari', href: '/azienda' },
    ],
};
