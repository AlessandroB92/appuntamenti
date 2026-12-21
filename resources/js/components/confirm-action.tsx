import { AlertTriangle, Copy, LoaderCircle } from 'lucide-react';
import { useState, type ReactElement, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

type Props = {
    trigger: ReactElement;
    title: string;
    description: string;
    confirmLabel: string;
    children?: ReactNode;
    destructive?: boolean;
    onConfirm: (finish: () => void) => void;
};

export function ConfirmAction({
    trigger,
    title,
    description,
    confirmLabel,
    children,
    destructive = true,
    onConfirm,
}: Props) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const Icon = destructive ? AlertTriangle : Copy;

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!busy) setOpen(value);
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent
                role="alertdialog"
                className="max-h-[92dvh] gap-5 overflow-y-auto rounded-2xl sm:max-w-md"
            >
                <DialogHeader className="text-left">
                    <div
                        className={
                            destructive
                                ? 'mb-2 w-fit rounded-xl bg-destructive/10 p-3 text-destructive'
                                : 'mb-2 w-fit rounded-xl bg-primary/10 p-3 text-primary'
                        }
                    >
                        <Icon className="size-6" aria-hidden="true" />
                    </div>
                    <DialogTitle className="text-xl">{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {children}
                <DialogFooter>
                    <Button
                        type="button"
                        disabled={busy}
                        variant="outline"
                        onClick={() => setOpen(false)}
                    >
                        Indietro
                    </Button>
                    <Button
                        type="button"
                        disabled={busy}
                        variant={destructive ? 'destructive' : 'default'}
                        onClick={() => {
                            setBusy(true);
                            onConfirm(() => {
                                setBusy(false);
                                setOpen(false);
                            });
                        }}
                    >
                        {busy && <LoaderCircle className="animate-spin" />}
                        {busy ? 'Operazione in corso…' : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
