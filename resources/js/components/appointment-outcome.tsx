import { router } from '@inertiajs/react';
import { useState } from 'react';

export type Outcome = 'completed' | 'no_show' | null;
export const outcomes = { completed: 'Completato', no_show: 'Cliente assente' };

export function AppointmentOutcome({
    company,
    event,
    saved,
}: {
    company: number;
    event: { id: number; customer: string; outcome: Outcome };
    saved?: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    return (
        <div>
            <select
                aria-label={'Esito di ' + event.customer}
                disabled={busy}
                value={event.outcome ?? ''}
                className={
                    'min-h-10 rounded-lg border px-3 text-sm font-medium ' +
                    (event.outcome === 'completed'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : event.outcome === 'no_show'
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'bg-background')
                }
                onChange={(e) => {
                    setBusy(true);
                    setError('');
                    router.patch(
                        '/admin/companies/' +
                            company +
                            '/calendar/' +
                            event.id +
                            '/outcome',
                        { outcome: e.target.value || null },
                        {
                            preserveScroll: true,
                            onSuccess: () => saved?.(),
                            onFinish: () => setBusy(false),
                            onError: (errors) =>
                                setError(
                                    errors.outcome ||
                                        'Aggiornamento non riuscito.',
                                ),
                        },
                    );
                }}
            >
                <option value="">
                    {event.outcome ? 'Rimuovi esito' : 'Registra esito'}
                </option>
                <option value="completed">Completato</option>
                <option value="no_show">Cliente assente</option>
            </select>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
