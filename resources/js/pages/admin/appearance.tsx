import { Head, Link, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { CompanyWorkspaceLayout } from '@/components/company-workspace-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    bookingTheme,
    defaultColor,
    standardQuestions,
    type BookingPage,
} from '@/lib/booking-page';

type Company = {
    id: number;
    slug: string;
    name: string;
    phone: string | null;
    email: string | null;
    is_active: boolean;
};
type Props = { company: Company; companies: Company[]; page: BookingPage };
const panel = 'space-y-4 rounded-2xl border bg-card p-5 shadow-sm';
const area =
    'mt-2 block w-full rounded-md border bg-background p-3 text-sm font-normal';

export default function Appearance(props: Props) {
    return <Editor key={props.company.id} {...props} />;
}

function Editor({ company, companies, page }: Props) {
    const root = '/admin/companies/' + company.id;
    const input = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState('');
    const form = useForm({
        logo: null as File | null,
        remove_logo: false,
        color: page.color ?? defaultColor,
        description: page.description ?? '',
        faq: page.faq ?? [],
        notice_hours: String(page.notice_hours ?? 0),
    });
    const { data, setData } = form;
    useEffect(() => {
        if (!data.logo) {
            setPreview('');
            return;
        }
        const url = URL.createObjectURL(data.logo);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [data.logo]);
    const logo = preview || (!data.remove_logo && page.logo);
    const theme = bookingTheme(data.color);
    function removeLogo() {
        if (input.current) input.current.value = '';
        setData({ ...data, logo: null, remove_logo: true });
    }
    return (
        <>
            <Head title={'Pagina pubblica · ' + company.name} />
            <CompanyWorkspaceLayout
                company={company}
                companies={companies}
                isSuperAdmin
                activeSection="appearance"
            >
                <form
                    className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(root + '/appearance', {
                            preserveScroll: true,
                            onSuccess: () => {
                                if (input.current) input.current.value = '';
                                setData({
                                    ...data,
                                    logo: null,
                                    remove_logo: false,
                                });
                            },
                        });
                    }}
                >
                    <div className="grid gap-5">
                        <section className={panel}>
                            <h2 className="text-xl font-semibold">
                                Identità aziendale
                            </h2>
                            <label className="block text-sm font-medium">
                                Logo
                                <input
                                    ref={input}
                                    className="mt-2 block w-full rounded-lg border p-2 file:mr-3 file:cursor-pointer file:rounded-md file:bg-muted file:px-3 file:py-2"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        if (file.size > 2097152) {
                                            form.setError(
                                                'logo',
                                                'Il logo supera 2 MB.',
                                            );
                                            e.target.value = '';
                                            return;
                                        }
                                        form.clearErrors('logo');
                                        setData({
                                            ...data,
                                            logo: file,
                                            remove_logo: false,
                                        });
                                    }}
                                />
                            </label>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                                PNG, JPEG o WebP fino a 2 MB e 3000 × 3000 pixel
                                {logo && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={removeLogo}
                                    >
                                        Rimuovi logo
                                    </Button>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-sm">
                                <label className="flex items-center gap-3 font-medium">
                                    Colore principale
                                    <input
                                        type="color"
                                        className="h-10 w-14 cursor-pointer rounded border p-1"
                                        value={data.color}
                                        onChange={(e) =>
                                            setData('color', e.target.value)
                                        }
                                    />
                                </label>
                                <code>{data.color}</code>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        setData('color', defaultColor)
                                    }
                                >
                                    Ripristina colore
                                </Button>
                            </div>
                            <label className="block text-sm font-medium">
                                Descrizione dell’attività
                                <textarea
                                    className={area}
                                    rows={3}
                                    maxLength={300}
                                    placeholder="Presenta la tua attività in poche righe"
                                    value={data.description}
                                    onChange={(e) =>
                                        setData('description', e.target.value)
                                    }
                                />
                                <span className="block text-right text-xs text-muted-foreground">
                                    {data.description.length}/300
                                </span>
                            </label>
                            <Link
                                className="text-sm text-primary underline"
                                href={root + '/configuration'}
                            >
                                Modifica le descrizioni dei servizi
                            </Link>
                        </section>
                        <section className={panel}>
                            <h2 className="text-xl font-semibold">
                                Modifiche e annullamenti
                            </h2>
                            <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
                                Preavviso minimo in ore
                                <input
                                    type="number"
                                    min={0}
                                    max={8760}
                                    step={1}
                                    required
                                    className="h-10 w-24 rounded-md border bg-background px-3"
                                    value={data.notice_hours}
                                    onChange={(event) =>
                                        setData(
                                            'notice_hours',
                                            event.target.value,
                                        )
                                    }
                                />
                            </label>
                            <p className="text-sm text-muted-foreground">
                                Con 0 il cliente può intervenire fino all’inizio
                                dell’appuntamento. Con 24 deve farlo almeno un
                                giorno prima. Il limite vale anche per il nuovo
                                orario scelto e si applica ai link già inviati.
                            </p>
                        </section>
                        <section className={panel}>
                            <h2 className="text-xl font-semibold">
                                Domande frequenti
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {data.faq.length
                                    ? 'Queste domande sostituiscono quelle standard. Rimuovile tutte per ripristinare le originali.'
                                    : 'La pagina usa le domande standard. Puoi copiarle e modificarle o creare il tuo elenco.'}
                            </p>
                            {data.faq.map((item, i) => (
                                <div
                                    className="grid gap-3 rounded-xl border p-4"
                                    key={i}
                                >
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor={'question-' + i}
                                            className="text-sm font-semibold"
                                        >
                                            Domanda {i + 1}
                                        </label>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={
                                                'Rimuovi domanda ' + (i + 1)
                                            }
                                            onClick={() =>
                                                setData(
                                                    'faq',
                                                    data.faq.filter(
                                                        (_, j) => i !== j,
                                                    ),
                                                )
                                            }
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                    <Input
                                        id={'question-' + i}
                                        required
                                        maxLength={160}
                                        value={item.question}
                                        onChange={(e) =>
                                            setData(
                                                'faq',
                                                data.faq.map((x, j) =>
                                                    j === i
                                                        ? {
                                                              ...x,
                                                              question:
                                                                  e.target
                                                                      .value,
                                                          }
                                                        : x,
                                                ),
                                            )
                                        }
                                    />
                                    <label className="text-sm font-medium">
                                        Risposta
                                        <textarea
                                            required
                                            className={area}
                                            rows={3}
                                            maxLength={800}
                                            value={item.answer}
                                            onChange={(e) =>
                                                setData(
                                                    'faq',
                                                    data.faq.map((x, j) =>
                                                        j === i
                                                            ? {
                                                                  ...x,
                                                                  answer: e
                                                                      .target
                                                                      .value,
                                                              }
                                                            : x,
                                                    ),
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                            ))}
                            <div className="flex flex-wrap gap-2">
                                {!data.faq.length && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            setData('faq', standardQuestions())
                                        }
                                    >
                                        Copia domande standard
                                    </Button>
                                )}
                                {data.faq.length < 12 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            setData('faq', [
                                                ...data.faq,
                                                { question: '', answer: '' },
                                            ])
                                        }
                                    >
                                        <Plus /> Aggiungi domanda
                                    </Button>
                                )}
                            </div>
                        </section>
                    </div>
                    <aside
                        className={panel + ' lg:sticky lg:top-5'}
                        style={theme}
                    >
                        <h2 className="font-semibold">Anteprima grafica</h2>
                        <div className="overflow-hidden rounded-xl border bg-white text-slate-900">
                            <div className="flex items-center gap-3 p-4 font-semibold [overflow-wrap:anywhere]">
                                {logo ? (
                                    <img
                                        src={logo}
                                        className="h-12 max-w-24 object-contain"
                                        alt="Logo"
                                    />
                                ) : (
                                    <span
                                        className="grid size-10 shrink-0 place-items-center rounded-lg text-white"
                                        style={{ background: 'var(--ink)' }}
                                    >
                                        {company.name.charAt(0)}
                                    </span>
                                )}
                                {company.name}
                            </div>
                            <div
                                className="space-y-3 p-5 [overflow-wrap:anywhere] text-white"
                                style={{
                                    background:
                                        'linear-gradient(145deg,color-mix(in srgb,var(--ink),black 48%),var(--ink))',
                                }}
                            >
                                <p className="text-sm">Prenotazioni online</p>
                                <strong className="block text-xl">
                                    {company.name}
                                </strong>
                                <p className="text-sm whitespace-pre-line">
                                    {data.description}
                                </p>
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            I colori chiari vengono scuriti dove serve per
                            mantenere leggibili i testi.
                        </p>
                        {Object.entries(form.errors).map(([field, message]) => (
                            <p
                                role="alert"
                                key={field}
                                className="text-sm text-destructive"
                            >
                                {message}
                            </p>
                        ))}
                        <Button
                            type="submit"
                            className="w-full"
                            disabled={form.processing}
                        >
                            {form.processing
                                ? 'Salvataggio…'
                                : 'Salva modifiche'}
                        </Button>
                        {company.is_active && (
                            <Button
                                asChild
                                variant="outline"
                                className="w-full"
                            >
                                <a
                                    href={'/prenota/' + company.slug}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Apri pagina pubblica <ExternalLink />
                                </a>
                            </Button>
                        )}
                    </aside>
                </form>
            </CompanyWorkspaceLayout>
        </>
    );
}
