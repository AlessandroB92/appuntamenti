import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Building2, Pencil, Plus } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';

const defaults = {
    name: '',
    trade_name: '',
    vat_number: '',
    tax_code: '',
    sdi_code: '',
    email: '',
    pec: '',
    phone: '',
    website: '',
    address: '',
    street_number: '',
    postal_code: '',
    city: '',
    province: '',
    country_code: 'IT',
};
type Field = keyof typeof defaults;
export type CompanyRegistryData = { id: number; name: string } & Partial<
    Record<Field, string | null>
>;
type FieldConfig = {
    key: Field;
    label: string;
    max: number;
    type?: string;
    placeholder?: string;
};
const groups: { title: string; fields: FieldConfig[] }[] = [
    {
        title: 'Identità e dati fiscali',
        fields: [
            { key: 'name', label: 'Ragione sociale *', max: 150 },
            { key: 'trade_name', label: 'Nome commerciale', max: 150 },
            { key: 'vat_number', label: 'Partita IVA', max: 11 },
            { key: 'tax_code', label: 'Codice fiscale', max: 16 },
            { key: 'sdi_code', label: 'Codice destinatario SDI', max: 7 },
        ],
    },
    {
        title: 'Contatti',
        fields: [
            { key: 'email', label: 'Email', max: 255, type: 'email' },
            { key: 'pec', label: 'PEC', max: 255, type: 'email' },
            { key: 'phone', label: 'Telefono', max: 40, type: 'tel' },
            {
                key: 'website',
                label: 'Sito web',
                max: 255,
                type: 'url',
                placeholder: 'https://...',
            },
        ],
    },
    {
        title: 'Sede legale',
        fields: [
            { key: 'address', label: 'Via / Piazza', max: 255 },
            { key: 'street_number', label: 'Numero civico', max: 20 },
            { key: 'postal_code', label: 'CAP', max: 5 },
            { key: 'city', label: 'Comune', max: 100 },
            { key: 'province', label: 'Provincia (sigla)', max: 2 },
        ],
    },
];

function RegistryDialog({
    company,
    close,
}: {
    company?: CompanyRegistryData;
    close: () => void;
}) {
    const initial = { ...defaults };
    for (const key of Object.keys(defaults) as Field[])
        initial[key] = company?.[key] ?? defaults[key];
    const form = useForm(initial);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) close();
            }}
        >
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Building2 className="size-5 text-primary" />{' '}
                        {company ? 'Anagrafica aziendale' : 'Nuova azienda'}
                    </DialogTitle>
                    <DialogDescription>
                        Inserisci i dati amministrativi e i recapiti. Solo la
                        ragione sociale è obbligatoria.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const options = {
                            preserveScroll: true,
                            onSuccess: close,
                        };
                        if (company)
                            form.patch(
                                '/admin/companies/' + company.id,
                                options,
                            );
                        else form.post('/admin/companies', options);
                    }}
                >
                    {groups.map((group) => (
                        <section
                            key={group.title}
                            className="rounded-xl border bg-muted/20 p-4"
                        >
                            <h3 className="mb-4 text-sm font-semibold">
                                {group.title}
                            </h3>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {group.fields.map((field) => (
                                    <div key={field.key} className="grid gap-2">
                                        <Label
                                            htmlFor={'registry-' + field.key}
                                        >
                                            {field.label}
                                        </Label>
                                        <Input
                                            id={'registry-' + field.key}
                                            type={field.type ?? 'text'}
                                            maxLength={field.max}
                                            required={field.key === 'name'}
                                            placeholder={field.placeholder}
                                            value={form.data[field.key]}
                                            onChange={(event) =>
                                                form.setData(
                                                    field.key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={form.errors[field.key]}
                                        />
                                    </div>
                                ))}
                                {group.title === 'Sede legale' && (
                                    <div className="grid gap-2">
                                        <Label>Paese</Label>
                                        <Input value="Italia" readOnly />
                                    </div>
                                )}
                            </div>
                        </section>
                    ))}
                    <DialogFooter>
                        <Button
                            variant="outline"
                            type="button"
                            onClick={close}
                            disabled={form.processing}
                        >
                            Annulla
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing
                                ? 'Salvataggio...'
                                : company
                                  ? 'Salva modifiche'
                                  : 'Crea azienda'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function CompanyRegistryButton({
    company,
}: {
    company?: CompanyRegistryData;
}) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button
                variant={company ? 'outline' : 'default'}
                onClick={() => setOpen(true)}
            >
                {company ? <Pencil /> : <Plus />}
                {company ? 'Anagrafica' : 'Nuova azienda'}
            </Button>
            {open && (
                <RegistryDialog
                    company={company}
                    close={() => setOpen(false)}
                />
            )}
        </>
    );
}
