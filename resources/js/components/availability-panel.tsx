import { ConfirmAction } from '@/components/confirm-action';
import { toast } from 'sonner';
import { Link, router, useForm } from '@inertiajs/react';
import { CalendarOff, TriangleAlert, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Conflict = {
    id: number;
    day: string;
    starts: string;
    customer: string;
    operator_id: number;
};
type Block = {
    id: number;
    operator_id: number | null;
    reason: string;
    first_day: string;
    last_day: string;
    starts: string | null;
    ends: string | null;
    conflicting: Conflict[];
};
export type AvailabilityProps = {
    personal: boolean;
    operators: { id: number; name: string }[];
    today: string;
    blocks: Block[];
};
const date = (value: string) => value.split('-').reverse().join('/');
const select = 'mt-1 h-10 w-full rounded-md border bg-background px-3';

export function AvailabilityPanel({
    companyId,
    absence,
    personal,
    operators,
    today,
    blocks,
}: AvailabilityProps & { companyId: number; absence: boolean }) {
    const path = '/admin/companies/' + companyId;
    const year = Number(today.slice(0, 4));
    const entries = blocks.filter((b) => Boolean(b.operator_id) === absence);
    const form = useForm({
        kind: absence ? 'absence' : 'closure',
        operator_id: absence ? String(operators[0]?.id ?? '') : '',
        first_day: today,
        last_day: today,
        starts: '',
        ends: '',
        reason: absence ? 'Ferie' : 'Chiusura straordinaria',
        year,
        confirmed: false,
        partial: false,
    });
    const { data, errors, setData } = form;
    const importing = data.kind === 'holidays';
    const name = (id: number | null) =>
        operators.find((o) => o.id === id)?.name;
    return (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(290px,360px)_1fr]">
            <form
                className="space-y-4 rounded-2xl border bg-card p-5 text-sm shadow-sm"
                onChangeCapture={() => form.clearErrors()}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.transform((values) => ({
                        ...values,
                        confirmed: Boolean(errors.confirmed),
                    }));
                    form.post(path + '/blocks', {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
            >
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <CalendarOff className="size-5 text-primary" />
                    {absence ? 'Nuova assenza' : 'Nuova chiusura'}
                </h2>
                {!absence && (
                    <select
                        className={select}
                        aria-label="Tipo di chiusura"
                        value={data.kind}
                        onChange={(e) => setData('kind', e.target.value)}
                    >
                        <option value="closure">Periodo personalizzato</option>
                        <option value="holidays">
                            Festività nazionali italiane
                        </option>
                    </select>
                )}
                {importing ? (
                    <>
                        <label className="block">
                            Anno
                            <select
                                className={select}
                                value={data.year}
                                onChange={(e) =>
                                    setData('year', Number(e.target.value))
                                }
                            >
                                <option>{year}</option>
                                <option>{year + 1}</option>
                            </select>
                        </label>
                        <p className="text-muted-foreground">
                            Aggiunge le festività da oggi in poi come chiusure
                            di tutte le sedi. Puoi rimuoverle singolarmente.
                        </p>
                    </>
                ) : (
                    <>
                        {absence && !personal && (
                            <label className="block">
                                Operatore
                                <select
                                    required
                                    className={select}
                                    value={data.operator_id}
                                    onChange={(e) =>
                                        setData('operator_id', e.target.value)
                                    }
                                >
                                    {!operators.length && (
                                        <option value="">
                                            Nessun operatore disponibile
                                        </option>
                                    )}
                                    {operators.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <label className="block">
                            Motivo
                            <Input
                                required
                                maxLength={100}
                                list="reasons"
                                value={data.reason}
                                onChange={(e) =>
                                    setData('reason', e.target.value)
                                }
                            />
                        </label>
                        <datalist id="reasons">
                            {(absence
                                ? ['Ferie', 'Malattia', 'Permesso', 'Altro']
                                : [
                                      'Chiusura straordinaria',
                                      'Ferie aziendali',
                                      'Festività locale',
                                  ]
                            ).map((r) => (
                                <option key={r} value={r} />
                            ))}
                        </datalist>
                        <div className="grid grid-cols-2 gap-2">
                            <label className="min-w-0">
                                Dal
                                <Input
                                    type="date"
                                    required
                                    min={today}
                                    value={data.first_day}
                                    onChange={(e) =>
                                        setData({
                                            ...data,
                                            first_day: e.target.value,
                                            last_day:
                                                data.last_day ===
                                                    data.first_day ||
                                                data.last_day < e.target.value
                                                    ? e.target.value
                                                    : data.last_day,
                                        })
                                    }
                                />
                            </label>
                            <label className="min-w-0">
                                Al
                                <Input
                                    type="date"
                                    required
                                    min={data.first_day}
                                    value={data.last_day}
                                    onChange={(e) =>
                                        setData('last_day', e.target.value)
                                    }
                                />
                            </label>
                        </div>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                className="size-4 accent-primary"
                                checked={data.partial}
                                onChange={(e) =>
                                    setData({
                                        ...data,
                                        partial: e.target.checked,
                                        starts: '',
                                        ends: '',
                                    })
                                }
                            />
                            Solo una fascia oraria ogni giorno
                        </label>
                        {data.partial && (
                            <div className="grid grid-cols-2 gap-2">
                                <label>
                                    Dalle
                                    <Input
                                        type="time"
                                        required
                                        value={data.starts}
                                        onChange={(e) =>
                                            setData('starts', e.target.value)
                                        }
                                    />
                                </label>
                                <label>
                                    Alle
                                    <Input
                                        type="time"
                                        required
                                        value={data.ends}
                                        onChange={(e) =>
                                            setData('ends', e.target.value)
                                        }
                                    />
                                </label>
                            </div>
                        )}
                    </>
                )}
                {errors.confirmed && (
                    <div
                        role="alert"
                        className="rounded-xl bg-amber-100 p-3 text-amber-950"
                    >
                        <strong>Appuntamenti da gestire</strong>
                        <p className="my-2 max-h-40 overflow-auto whitespace-pre-line">
                            {errors.confirmed}
                        </p>
                        Questi appuntamenti rimarranno confermati. Vuoi
                        procedere?
                    </div>
                )}
                {Object.entries(errors)
                    .filter(([key]) => key !== 'confirmed')
                    .map(([key, message]) => (
                        <p role="alert" key={key} className="text-destructive">
                            {message}
                        </p>
                    ))}
                <Button
                    className="w-full"
                    disabled={form.processing || (absence && !operators.length)}
                >
                    {errors.confirmed
                        ? 'Conferma comunque'
                        : importing
                          ? 'Importa festività'
                          : absence
                            ? 'Salva assenza'
                            : 'Salva chiusura'}
                </Button>
            </form>
            <section className="min-w-0 divide-y rounded-2xl border bg-card shadow-sm">
                <h2 className="p-5 font-semibold">
                    {absence ? 'Assenze' : 'Chiusure'} in corso e in programma ·{' '}
                    {entries.length}
                </h2>
                {!entries.length && (
                    <p className="p-8 text-center text-sm text-muted-foreground">
                        Nessun periodo in programma.
                    </p>
                )}
                {entries.map((b) => (
                    <article key={b.id} className="space-y-2 p-5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                            <strong className="break-words">
                                {absence && name(b.operator_id) + ' · '}
                                {b.reason}
                            </strong>
                            <ConfirmAction
                                trigger={
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label={'Rimuovi ' + b.reason}
                                    >
                                        <Trash2 className="size-4 text-destructive" />
                                    </Button>
                                }
                                title={
                                    absence
                                        ? 'Rimuovere l’assenza?'
                                        : 'Rimuovere la chiusura?'
                                }
                                description="Gli orari liberi torneranno prenotabili."
                                confirmLabel="Rimuovi periodo"
                                onConfirm={(finish) =>
                                    router.delete(path + '/blocks/' + b.id, {
                                        preserveScroll: true,
                                        onFinish: finish,
                                        onError: () =>
                                            toast.error(
                                                'Impossibile rimuovere il periodo.',
                                            ),
                                    })
                                }
                            >
                                <div className="rounded-xl border bg-muted/40 p-4 text-sm">
                                    <strong>
                                        {absence && name(b.operator_id) + ' · '}
                                        {b.reason}
                                    </strong>
                                    <p>
                                        {date(b.first_day)}
                                        {b.last_day !== b.first_day &&
                                            ' – ' + date(b.last_day)}{' '}
                                        ·{' '}
                                        {b.starts
                                            ? b.starts.slice(0, 5) +
                                              ' – ' +
                                              b.ends?.slice(0, 5)
                                            : 'Intera giornata'}
                                    </p>
                                </div>
                            </ConfirmAction>
                        </div>
                        <p>
                            {date(b.first_day)}
                            {b.last_day !== b.first_day &&
                                ' – ' + date(b.last_day)}{' '}
                            ·{' '}
                            {b.starts
                                ? b.starts.slice(0, 5) +
                                  ' – ' +
                                  b.ends?.slice(0, 5)
                                : 'Intera giornata'}
                        </p>
                        {!!b.conflicting.length && (
                            <div className="space-y-2 rounded-xl bg-amber-100 p-3 text-amber-950">
                                <strong className="flex items-center gap-2">
                                    <TriangleAlert className="size-4" />
                                    Appuntamenti da gestire
                                </strong>
                                {b.conflicting.map((c) => (
                                    <Link
                                        className="block underline"
                                        key={c.id}
                                        href={
                                            path +
                                            '/calendar?view=day&date=' +
                                            c.day
                                        }
                                    >
                                        {date(c.day)} · {c.starts.slice(0, 5)} ·{' '}
                                        {c.customer} · {name(c.operator_id)}
                                    </Link>
                                ))}
                            </div>
                        )}
                    </article>
                ))}
            </section>
        </div>
    );
}
