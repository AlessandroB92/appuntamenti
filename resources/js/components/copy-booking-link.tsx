import { Copy } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function CopyBookingLink({ path }: { path: string }) {
    const [manual, setManual] = useState('');
    async function copy() {
        const url = new URL(path, window.location.origin).href;
        try {
            await navigator.clipboard.writeText(url);
            toast.success('Link di prenotazione copiato.');
        } catch {
            setManual(url);
        }
    }

    return (
        <>
            <Button type="button" variant="outline" onClick={copy}>
                <Copy />
                Copia link
            </Button>
            <Dialog open={!!manual} onOpenChange={() => setManual('')}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Copia il link di prenotazione</DialogTitle>
                        <DialogDescription>
                            Il browser ha bloccato la copia automatica. Copia il
                            testo selezionato.
                        </DialogDescription>
                    </DialogHeader>
                    <Input
                        aria-label="Link di prenotazione"
                        readOnly
                        value={manual}
                        onFocus={(e) => e.target.select()}
                    />
                    <Button onClick={() => setManual('')}>Chiudi</Button>
                </DialogContent>
            </Dialog>
        </>
    );
}
