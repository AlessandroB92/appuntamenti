import { usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCheck,
    LockKeyhole,
    MessageCircle,
    Send,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Emoji, EmojiText, choices } from './chat-emoji';
import {
    CalendarDays,
    Paperclip,
    Reply,
    Search,
    SmilePlus,
} from 'lucide-react';
import type { User } from '@/types/auth';

type Member = Pick<User, 'id' | 'name' | 'role'> & { online: boolean };
type Booking = { id: number; day: string; starts: string; customer: string };
type Text = {
    id: number;
    sender_id: number;
    body: string;
    file_name: string | null;
    is_admin_author: boolean;
};
type Message = Text & {
    is_system: boolean;
    created_at: string;
    file_type: string | null;
    reply: Text | null;
    shared: boolean;
    appointment: Booking | null;
    reactions: { emoji: string; count: number; mine: boolean }[];
};
const reactions = ['👍', '❤️', '😂', '🎉', '😮', '🙏'];
const summary = (m: Text) => m.body || m.file_name || 'Appuntamento';
const bookingLabel = (b: Booking) =>
    b.day.split('-').reverse().join('/') +
    ' · ' +
    b.starts.slice(0, 5) +
    ' · ' +
    b.customer;
type Data = {
    company: string;
    support: boolean;
    members: Member[];
    contacts: number[];
    unread: Record<number, number>;
    notices: {
        notice: string;
        peer: number;
        user_id: number;
        emoji: string;
        message: number;
    }[];
    messages: Message[];
    readThrough: number;
};
type Socket = { key: string; host: string; port: number; secure: boolean };
const roles = {
    operator: 'Operatore',
    company_admin: 'Amministratore',
    super_admin: 'Super Admin',
};

function csrf() {
    return decodeURIComponent(
        document.cookie
            .split('; ')
            .find((v) => v.startsWith('XSRF-TOKEN='))
            ?.slice(11) ?? '',
    );
}

async function request(path: string, body?: object, method = 'POST') {
    const res = await fetch(path, {
        method: body ? method : 'GET',
        headers: {
            Accept: 'application/json',
            ...(body instanceof FormData
                ? {}
                : { 'Content-Type': 'application/json' }),
            'X-XSRF-TOKEN': csrf(),
        },
        body: body instanceof FormData ? body : JSON.stringify(body),
        cache: 'no-store',
    });
    if (!res.ok) throw new Error(String(res.status));
    return res;
}

export function CompanyChat() {
    const { auth, chatCompany, chatSocket, chatJoined } = usePage<{
        chatJoined: boolean;
        chatCompany: number | null;
        chatSocket: Socket | null;
    }>().props;
    if (!chatCompany || !auth.user?.email_verified_at) return null;
    return (
        <Membership
            key={chatCompany + ':' + auth.user.id + ':' + chatJoined}
            initial={chatJoined}
            me={auth.user}
            company={chatCompany}
            socket={chatSocket}
        />
    );
}

type ChatProps = { me: User; company: number; socket: Socket | null };

function Membership({ initial, ...props }: ChatProps & { initial: boolean }) {
    const [joined, setJoined] = useState(initial);
    const [entering, setEntering] = useState(false);
    const [pending, setPending] = useState(false);
    const owner = props.me.role === 'super_admin';

    async function change(enabled: boolean) {
        setPending(true);
        try {
            await request(
                '/chat/' + props.company + '/support',
                { enabled },
                'PUT',
            );
            setEntering(enabled);
            setJoined(enabled);
            toast.success(
                enabled
                    ? 'Sei entrato nella chat aziendale.'
                    : 'Hai lasciato la chat aziendale.',
            );
        } catch {
            toast.error('Impossibile aggiornare la partecipazione. Riprova.');
        } finally {
            setPending(false);
        }
    }

    if (owner && !joined)
        return (
            <button
                disabled={pending}
                onClick={() => change(true)}
                className="ml-auto flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
            >
                <MessageCircle size={18} />
                {pending ? 'Accesso…' : 'Entra in chat'}
            </button>
        );
    return (
        <Chat
            {...props}
            entering={entering}
            leaving={pending}
            leave={() => change(false)}
            onDenied={owner ? () => setJoined(false) : undefined}
        />
    );
}

function Chat({
    me,
    company,
    socket,
    entering,
    leaving,
    leave,
    onDenied,
}: ChatProps & {
    entering: boolean;
    leaving: boolean;
    leave: () => void;
    onDenied?: () => void;
}) {
    const base = '/chat/' + company;
    const [open, setOpen] = useState(entering);
    const [peer, setPeer] = useState<number | null>(null);
    const [data, setData] = useState<Data>();
    const [failed, setFailed] = useState(false);
    const [live, setLive] = useState(false);
    const [version, refresh] = useState(0);
    const [drafts, setDrafts] = useState<Record<number, string>>({});
    const [busy, setBusy] = useState(false);
    const [file, setFile] = useState<File>();
    const [booking, setBooking] = useState<Booking>();
    const [reply, setReply] = useState<Text>();
    const [panel, setPanel] = useState<
        'emoji' | 'booking' | 'search' | number
    >();
    const [query, setQuery] = useState('');
    const upload = useRef<HTMLInputElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    function clearExtras() {
        setFile(undefined);
        setBooking(undefined);
        setReply(undefined);
        setPanel(undefined);
    }
    function search(value: string) {
        if (value === query) return;
        previous.current = [];
        setQuery(value);
        setOlder([]);
        setMore(true);
        setLoaded(null);
    }
    const filter = '&q=' + encodeURIComponent(query);
    const [older, setOlder] = useState<Message[]>([]);
    const [more, setMore] = useState(true);
    const scroll = useRef<HTMLDivElement>(null);
    const previous = useRef<Message[]>([]);
    const lastUnread = useRef<Data['unread'] | null>(null);
    const button = useRef<HTMLButtonElement>(null);
    const active = open ? peer : null;
    const seen = useRef(new Set<string>());
    const unread = Object.values(data?.unread ?? {}).reduce(
        (a, b) => a + Number(b),
        0,
    );
    const total = unread + (data?.notices.length ?? 0);
    const roomCount = (id: number) =>
        Number(data?.unread[id] ?? 0) +
        (data?.notices.filter((n) => n.peer === id).length ?? 0);
    const { key, host, port, secure } = socket ?? {};
    const [loaded, setLoaded] = useState<number | null>(null);
    const messages =
        loaded === active && active !== null ? (data?.messages ?? []) : [];
    const latest = messages.at(-1)?.id;

    useEffect(() => {
        if (!data) return;
        const before = lastUnread.current;
        lastUnread.current = data.unread;
        if (
            before &&
            Object.entries(data.unread).some(
                ([room, count]) =>
                    (Number(room) !== active ||
                        query ||
                        !document.hasFocus()) &&
                    Number(count) > Number(before[Number(room)] ?? 0),
            )
        ) {
            toast.info('Nuovi messaggi nella chat di ' + data.company, {
                id: 'chat-' + company,
                action: {
                    label: 'Apri',
                    onClick: () => {
                        setPeer(null);
                        setOpen(true);
                    },
                },
            });
        }
    }, [data, active, company, query]);

    useEffect(() => {
        if (!key || !host || (location.protocol === 'https:' && !secure))
            return;
        let cancelled = false;
        let disconnect: (() => void) | undefined;
        void Promise.all([import('laravel-echo'), import('pusher-js')])
            .then(([{ default: Echo }, { default: Pusher }]) => {
                if (cancelled) return;
                const echo = new Echo({
                    broadcaster: 'reverb',
                    key,
                    Pusher,
                    wsHost: host,
                    wsPort: port,
                    wssPort: port,
                    forceTLS: secure,
                    enabledTransports: ['ws', 'wss'],
                    auth: {
                        headers: {
                            'X-XSRF-TOKEN': csrf(),
                            Accept: 'application/json',
                        },
                    },
                });
                echo.private('chat.' + me.id)
                    .listen('.chat.changed', () => refresh((v) => v + 1))
                    .subscribed(() => {
                        setLive(true);
                        refresh((v) => v + 1);
                    });
                echo.connector.pusher.connection.bind(
                    'state_change',
                    ({ current }: { current: string }) => {
                        if (current !== 'connected') setLive(false);
                    },
                );
                disconnect = () => echo.disconnect();
            })
            .catch(() => setLive(false));
        return () => {
            cancelled = true;
            disconnect?.();
        };
    }, [key, host, port, secure, me.id]);

    useEffect(() => {
        let cancelled = false;
        let loading = false;
        async function load() {
            if (loading || document.hidden) return;
            loading = true;
            try {
                const res = await request(
                    base + (active === null ? '' : '?peer=' + active + filter),
                );
                const next: Data = await res.json();
                if (cancelled) return;
                const fresh = next.notices.filter(
                    (n) => !seen.current.has(n.notice),
                );
                seen.current = new Set(next.notices.map((n) => n.notice));
                for (const room of new Set(fresh.map((n) => n.peer))) {
                    const batch = fresh.filter((n) => n.peer === room);
                    const reaction = batch[0];
                    const author =
                        next.members.find((m) => m.id === reaction.user_id)
                            ?.name ?? 'Un collega';
                    toast(
                        batch.length === 1
                            ? author + ' ha reagito al tuo messaggio'
                            : batch.length + ' nuove reazioni ai tuoi messaggi',
                        {
                            description:
                                room === 0
                                    ? 'Generale · ' + next.company
                                    : 'Chat privata · ' + author,
                            icon: <Emoji value={reaction.emoji} size={20} />,
                            action:
                                room === active
                                    ? undefined
                                    : {
                                          label: 'Apri',
                                          onClick: () => {
                                              select(room);
                                              setOpen(true);
                                          },
                                      },
                        },
                    );
                }
                const first = next.messages[0]?.id;
                if (first && previous.current.length) {
                    const shifted = previous.current.filter(
                        (m) => m.id < first,
                    );
                    if (shifted.length)
                        setOlder((old) =>
                            old.length ? [...old, ...shifted] : old,
                        );
                }
                previous.current = next.messages;
                setData(next);
                setLoaded(active);
                setFailed(false);
                const id = next.messages.at(-1)?.id;
                const notices = next.notices
                    .filter((n) => n.peer === active && id && n.message <= id)
                    .slice(0, 500)
                    .map((n) => n.notice);
                if (
                    active !== null &&
                    !query &&
                    (next.unread[active] || notices.length) &&
                    id &&
                    !document.hidden &&
                    document.hasFocus()
                ) {
                    await request(base + '/read', {
                        peer: active,
                        id,
                        notices,
                    });
                    if (!cancelled)
                        setData({
                            ...next,
                            notices: next.notices.filter(
                                (n) => !notices.includes(n.notice),
                            ),
                            unread: { ...next.unread, [active]: 0 },
                        });
                }
            } catch (e) {
                if (cancelled) return;
                if (
                    e instanceof Error &&
                    ['401', '403', '404'].includes(e.message)
                ) {
                    if (e.message === '403') onDenied?.();
                    setData(undefined);
                    setOlder([]);
                    setPeer(null);
                    setOpen(false);
                }
                setFailed(true);
            } finally {
                loading = false;
            }
        }
        void load();
        const timer = setInterval(
            load,
            open ? (live ? 15000 : 4000) : live ? 25000 : 15000,
        );
        window.addEventListener('focus', load);
        document.addEventListener('visibilitychange', load);
        return () => {
            cancelled = true;
            clearInterval(timer);
            window.removeEventListener('focus', load);
            document.removeEventListener('visibilitychange', load);
        };
    }, [base, active, open, version, live, filter, query]);

    useEffect(() => {
        if (scroll.current)
            scroll.current.scrollTop = scroll.current.scrollHeight;
    }, [latest, active]);

    function close() {
        clearExtras();
        search('');
        setOpen(false);
        setOlder([]);
        setMore(true);
        button.current?.focus();
    }
    function select(id: number | null) {
        clearExtras();
        search('');
        previous.current = [];
        setPeer(id);
        setOlder([]);
        setMore(true);
        setLoaded(null);
    }
    async function send() {
        if (peer === null || busy || !(drafts[peer]?.trim() || file || booking))
            return;
        setBusy(true);
        try {
            const payload = new FormData();
            payload.set('peer', String(peer));
            payload.set('body', drafts[peer]?.trim() ?? '');
            if (file) payload.set('file', file);
            if (booking) payload.set('appointment_id', String(booking.id));
            if (reply) payload.set('reply_id', String(reply.id));
            await request(base + '/messages', payload);
            clearExtras();
            search('');
            setDrafts((prev) => ({ ...prev, [peer]: '' }));
            refresh((v) => v + 1);
        } catch (e) {
            toast.error(
                e instanceof Error && e.message === '422'
                    ? 'Controlla il messaggio e il formato del file (JPG, PNG, WebP o PDF fino a 5 MB).'
                    : 'Messaggio non inviato. Controlla la disponibilità degli allegati e riprova.',
            );
        } finally {
            setBusy(false);
        }
    }
    async function react(m: Message, emoji: string) {
        setPanel(undefined);
        const selected = m.reactions.some((r) => r.mine && r.emoji === emoji)
            ? null
            : emoji;
        try {
            await request(
                base + '/reactions/' + m.id,
                { peer, emoji: selected },
                'PUT',
            );
            setOlder((old) =>
                old.map((item) => {
                    if (item.id !== m.id) return item;
                    const updated = item.reactions
                        .map((r) => ({
                            ...r,
                            mine: r.emoji === selected,
                            count:
                                r.count -
                                Number(r.mine) +
                                Number(r.emoji === selected),
                        }))
                        .filter((r) => r.count);
                    if (selected && !updated.some((r) => r.mine))
                        updated.push({ emoji: selected, count: 1, mine: true });
                    return { ...item, reactions: updated };
                }),
            );
            refresh((v) => v + 1);
        } catch {
            toast.error('Reazione non salvata.');
        }
    }
    const people = data?.members ?? [];
    const online = (id: number) =>
        people.some((member) => member.id === id && member.online);
    const authorName = (message: Text) =>
        message.is_admin_author ? 'Super Admin' : name(message.sender_id);
    const name = (id: number) =>
        id ? (people.find((m) => m.id === id)?.name ?? 'Utente') : 'Generale';
    const rows = [...older, ...messages];
    async function history() {
        if (!rows.length || busy) return;
        const el = scroll.current;
        setBusy(true);
        try {
            const prev: Data = await (
                await request(
                    base + '?peer=' + peer + filter + '&before=' + rows[0].id,
                )
            ).json();
            if (!el || el !== scroll.current) return;
            const height = el.scrollHeight;
            setOlder((old) => [...prev.messages, ...old]);
            setMore(prev.messages.length === 50);
            requestAnimationFrame(() => {
                el.scrollTop += el.scrollHeight - height;
            });
        } catch {
            toast.error('Cronologia non disponibile.');
        } finally {
            setBusy(false);
        }
    }
    function row(id: number, label: string) {
        const connected = online(id);
        return (
            <button
                key={id}
                onClick={() => select(id)}
                className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-muted"
            >
                <span
                    className={
                        'grid size-10 shrink-0 place-items-center rounded-full font-semibold ' +
                        (id
                            ? 'bg-muted text-sm ring-2 ring-offset-2 ring-offset-background ' +
                              (connected
                                  ? 'ring-emerald-500'
                                  : 'ring-slate-300 dark:ring-slate-600')
                            : 'bg-teal-700 text-white')
                    }
                >
                    {id ? (
                        name(id)
                            .split(' ')
                            .slice(0, 2)
                            .map((s) => s[0])
                            .join('')
                            .toUpperCase()
                    ) : (
                        <Users size={19} />
                    )}
                </span>
                <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">
                        {name(id)}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                        {id && label === 'Super Admin' ? '' : label}
                        {id > 0 && (
                            <span
                                className={
                                    connected
                                        ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                        : ''
                                }
                            >
                                {label !== 'Super Admin' && ' · '}
                                {connected ? 'Online' : 'Offline'}
                            </span>
                        )}
                    </span>
                </span>
                {roomCount(id) > 0 && (
                    <span className="rounded-full bg-teal-700 px-2 py-1 text-xs text-white">
                        {roomCount(id)}
                    </span>
                )}
            </button>
        );
    }
    return (
        <>
            <button
                ref={button}
                aria-label={'Chat aziendale, ' + total + ' notifiche non lette'}
                aria-expanded={open}
                onClick={() => (open ? close() : setOpen(true))}
                className="relative ml-auto grid size-9 shrink-0 place-items-center rounded-full hover:bg-muted"
            >
                <MessageCircle size={21} />
                {total > 0 && (
                    <span
                        aria-live="polite"
                        className="absolute -top-1 -right-1 rounded-full bg-teal-700 px-1.5 text-xs font-bold text-white"
                    >
                        {total > 99 ? '99+' : total}
                    </span>
                )}
            </button>
            {open &&
                createPortal(
                    <aside
                        aria-label="Chat aziendale"
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') close();
                        }}
                        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-background text-foreground shadow-2xl"
                    >
                        <header className="flex items-center gap-3 border-b p-4">
                            {peer !== null ? (
                                <button
                                    aria-label="Conversazioni"
                                    onClick={() => select(null)}
                                >
                                    <ArrowLeft size={20} />
                                </button>
                            ) : (
                                <MessageCircle className="text-teal-600" />
                            )}
                            <div className="min-w-0 flex-1">
                                <h2 className="truncate font-semibold">
                                    {peer === null
                                        ? 'Chat aziendale'
                                        : name(peer)}
                                </h2>
                                <p className="truncate text-xs text-muted-foreground">
                                    {data?.company} ·{' '}
                                    {peer
                                        ? online(peer)
                                            ? 'Online'
                                            : 'Offline'
                                        : live
                                          ? 'In tempo reale'
                                          : 'Aggiornamento automatico'}
                                </p>
                            </div>
                            {peer !== null && (
                                <button
                                    aria-label="Cerca nella conversazione"
                                    onClick={() => {
                                        search('');
                                        setPanel(
                                            panel === 'search'
                                                ? undefined
                                                : 'search',
                                        );
                                    }}
                                >
                                    <Search size={18} />
                                </button>
                            )}
                            <button aria-label="Chiudi chat" onClick={close}>
                                <X size={20} />
                            </button>
                        </header>
                        {peer !== null && panel === 'search' && (
                            <form
                                className="flex items-center gap-2 border-b p-3"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    const term = new FormData(
                                        e.currentTarget,
                                    ).get('term');
                                    if (typeof term === 'string') {
                                        search(term.trim());
                                    }
                                }}
                            >
                                <input
                                    name="term"
                                    autoFocus
                                    maxLength={100}
                                    className="w-full rounded-lg border p-2 text-sm"
                                    placeholder="Testo o nome del file"
                                    aria-label="Cerca messaggi"
                                />
                                <button className="text-sm font-medium">
                                    Cerca
                                </button>
                            </form>
                        )}
                        {query && (
                            <button
                                className="truncate bg-muted p-2 text-xs"
                                onClick={() => {
                                    search('');
                                    setPanel(undefined);
                                }}
                            >
                                Risultati per “{query}” · Torna alla chat ×
                            </button>
                        )}
                        {failed && (
                            <p
                                role="alert"
                                className="p-3 text-sm text-destructive"
                            >
                                Connessione interrotta. Nuovo tentativo in
                                corso.
                            </p>
                        )}
                        {!data ? (
                            <p className="p-6 text-sm">Caricamento…</p>
                        ) : peer === null ? (
                            <div className="flex-1 overflow-y-auto p-4">
                                {row(
                                    0,
                                    'Tutta l’azienda · ' +
                                        people.length +
                                        ' partecipanti',
                                )}
                                {me.role !== 'super_admin' && (
                                    <>
                                        <h3 className="mt-4 flex items-center gap-2 border-t px-3 pt-5 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                            <LockKeyhole size={14} />
                                            Messaggi privati
                                        </h3>
                                        {people
                                            .filter((m) =>
                                                data.contacts.includes(m.id),
                                            )
                                            .map((m) =>
                                                row(m.id, roles[m.role]),
                                            )}
                                        {data.contacts.length === 0 && (
                                            <p className="p-3 text-sm text-muted-foreground">
                                                Qui appariranno i colleghi con
                                                email verificata.
                                            </p>
                                        )}
                                    </>
                                )}
                                {me.role === 'super_admin' && (
                                    <div className="mt-6 rounded-xl border p-4 text-sm">
                                        <strong>
                                            Partecipi come super admin
                                        </strong>
                                        <p className="my-2 text-xs leading-5 text-muted-foreground">
                                            Uscendo smetti di ricevere notifiche
                                            da questa azienda. Puoi rientrare
                                            quando vuoi e ritrovare lo storico.
                                        </p>
                                        <button
                                            disabled={leaving}
                                            className="font-semibold text-destructive underline underline-offset-4"
                                            onClick={leave}
                                        >
                                            {leaving
                                                ? 'Uscita…'
                                                : 'Esci dalla chat aziendale'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <div
                                    ref={scroll}
                                    role="log"
                                    className="flex-1 space-y-3 overflow-y-auto bg-muted/40 p-4"
                                >
                                    {more && messages.length === 50 && (
                                        <button
                                            className="block w-full text-center text-xs underline"
                                            disabled={busy}
                                            onClick={history}
                                        >
                                            Messaggi precedenti
                                        </button>
                                    )}
                                    {!rows.length && loaded === peer && (
                                        <p className="mx-auto mt-16 max-w-56 text-center text-sm text-muted-foreground">
                                            {query ? (
                                                'Nessun risultato.'
                                            ) : (
                                                <>
                                                    {peer
                                                        ? 'Questa conversazione è privata.'
                                                        : 'Questo spazio è dedicato a tutto il team.'}{' '}
                                                    Scrivi il primo messaggio.
                                                </>
                                            )}
                                        </p>
                                    )}
                                    {rows.map((m) => {
                                        if (m.is_system)
                                            return (
                                                <div
                                                    key={m.id}
                                                    className="mx-auto w-fit rounded-2xl border bg-background px-4 py-2 text-center text-xs text-muted-foreground"
                                                >
                                                    <span className="font-medium text-foreground">
                                                        {m.body}
                                                    </span>
                                                    <time
                                                        className="mt-1 block text-[10px]"
                                                        dateTime={m.created_at}
                                                    >
                                                        {new Date(
                                                            m.created_at,
                                                        ).toLocaleString(
                                                            'it-IT',
                                                            {
                                                                dateStyle:
                                                                    'short',
                                                                timeStyle:
                                                                    'short',
                                                            },
                                                        )}
                                                    </time>
                                                </div>
                                            );
                                        const mine = m.sender_id === me.id;
                                        return (
                                            <div
                                                key={m.id}
                                                className={
                                                    'w-fit max-w-[85%] rounded-2xl px-4 py-2 shadow-sm ' +
                                                    (mine
                                                        ? 'ml-auto rounded-br-sm bg-teal-700 text-white'
                                                        : 'rounded-bl-sm border bg-background')
                                                }
                                            >
                                                {!mine && !peer && (
                                                    <strong className="text-xs text-teal-600">
                                                        {authorName(m)}
                                                    </strong>
                                                )}
                                                {m.reply && (
                                                    <div className="my-1 rounded-md border-l-2 bg-black/10 px-2 py-1 text-xs">
                                                        <strong>
                                                            {authorName(
                                                                m.reply,
                                                            )}
                                                        </strong>
                                                        <p className="line-clamp-2 break-all">
                                                            {summary(m.reply)}
                                                        </p>
                                                    </div>
                                                )}
                                                {m.file_name && (
                                                    <a
                                                        className="my-1 block rounded-lg bg-black/10 p-2 text-xs break-all underline"
                                                        href={
                                                            base +
                                                            '/files/' +
                                                            m.id +
                                                            '?peer=' +
                                                            peer
                                                        }
                                                        download
                                                    >
                                                        {m.file_type?.startsWith(
                                                            'image/',
                                                        ) && (
                                                            <img
                                                                loading="lazy"
                                                                alt=""
                                                                className="mb-2 h-36 w-full rounded-md object-contain"
                                                                src={
                                                                    base +
                                                                    '/files/' +
                                                                    m.id +
                                                                    '?peer=' +
                                                                    peer +
                                                                    '&preview=1'
                                                                }
                                                            />
                                                        )}
                                                        ↓ {m.file_name}
                                                    </a>
                                                )}
                                                {m.shared &&
                                                    (m.appointment ? (
                                                        <a
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            href={
                                                                '/admin/companies/' +
                                                                company +
                                                                '/calendar?view=day&date=' +
                                                                m.appointment
                                                                    .day +
                                                                '#appointment-' +
                                                                m.appointment.id
                                                            }
                                                            className="my-1 block rounded-lg bg-black/10 p-2 text-xs"
                                                        >
                                                            <strong className="flex gap-2">
                                                                <CalendarDays
                                                                    size={14}
                                                                />{' '}
                                                                Apri nel
                                                                calendario
                                                            </strong>
                                                            {bookingLabel(
                                                                m.appointment,
                                                            )}
                                                        </a>
                                                    ) : (
                                                        <p className="text-xs italic">
                                                            Appuntamento non
                                                            disponibile
                                                        </p>
                                                    ))}
                                                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                                                    <EmojiText text={m.body} />
                                                </p>
                                                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-80">
                                                    <button
                                                        aria-label="Rispondi"
                                                        className="p-1"
                                                        onClick={() => {
                                                            setReply(m);
                                                            setPanel(undefined);
                                                            input.current?.focus();
                                                        }}
                                                    >
                                                        <Reply size={15} />
                                                    </button>
                                                    <button
                                                        aria-label="Reagisci"
                                                        className="mr-auto p-1"
                                                        onClick={() =>
                                                            setPanel(
                                                                panel === m.id
                                                                    ? undefined
                                                                    : m.id,
                                                            )
                                                        }
                                                    >
                                                        <SmilePlus size={15} />
                                                    </button>
                                                    {new Date(
                                                        m.created_at,
                                                    ).toLocaleString('it-IT', {
                                                        dateStyle: 'short',
                                                        timeStyle: 'short',
                                                    })}
                                                    {mine && (
                                                        <Receipt
                                                            read={
                                                                m.id <=
                                                                data.readThrough
                                                            }
                                                            group={peer === 0}
                                                        />
                                                    )}
                                                </div>
                                                {panel === m.id && (
                                                    <div className="flex flex-wrap gap-1 rounded-xl bg-background p-1">
                                                        {reactions.map(
                                                            (icon) => (
                                                                <button
                                                                    key={icon}
                                                                    className="rounded-lg p-1 transition-transform hover:scale-125 hover:bg-muted"
                                                                    onClick={() =>
                                                                        react(
                                                                            m,
                                                                            icon,
                                                                        )
                                                                    }
                                                                >
                                                                    <Emoji
                                                                        value={
                                                                            icon
                                                                        }
                                                                        size={
                                                                            27
                                                                        }
                                                                    />
                                                                </button>
                                                            ),
                                                        )}
                                                    </div>
                                                )}
                                                <div className="flex flex-wrap gap-1">
                                                    {m.reactions.map((r) => (
                                                        <button
                                                            key={r.emoji}
                                                            aria-pressed={
                                                                r.mine
                                                            }
                                                            title={
                                                                r.mine
                                                                    ? 'Rimuovi la tua reazione'
                                                                    : 'Aggiungi questa reazione'
                                                            }
                                                            className={
                                                                'inline-flex items-center gap-1 rounded-full border bg-white px-2 text-xs text-slate-900 focus-visible:ring-2 focus-visible:ring-teal-400 ' +
                                                                (r.mine
                                                                    ? 'border-teal-500'
                                                                    : 'border-slate-300')
                                                            }
                                                            onClick={() =>
                                                                react(
                                                                    m,
                                                                    r.emoji,
                                                                )
                                                            }
                                                        >
                                                            <Emoji
                                                                value={r.emoji}
                                                                size={19}
                                                            />
                                                            {r.count}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="max-h-[38vh] overflow-y-auto border-t px-4 pt-2">
                                    {reply && (
                                        <button
                                            className="block w-full truncate rounded-lg bg-muted p-2 text-left text-xs"
                                            onClick={() => setReply(undefined)}
                                        >
                                            × Risposta a {authorName(reply)} ·{' '}
                                            {summary(reply)}
                                        </button>
                                    )}
                                    {file && (
                                        <button
                                            className="block w-full truncate p-1 text-left text-xs"
                                            onClick={() => setFile(undefined)}
                                        >
                                            × {file.name}
                                        </button>
                                    )}
                                    {booking && (
                                        <button
                                            className="block w-full truncate p-1 text-left text-xs"
                                            onClick={() =>
                                                setBooking(undefined)
                                            }
                                        >
                                            × {bookingLabel(booking)}
                                        </button>
                                    )}
                                    {panel === 'emoji' && (
                                        <div className="grid grid-cols-8 gap-1 rounded-xl bg-muted/60 p-2">
                                            {choices.map((icon) => (
                                                <button
                                                    className="grid aspect-square place-items-center rounded-lg p-1 transition-transform hover:scale-125 hover:bg-background"
                                                    key={icon}
                                                    onClick={() => {
                                                        setDrafts((d) => ({
                                                            ...d,
                                                            [peer]: (
                                                                (d[peer] ??
                                                                    '') + icon
                                                            ).slice(0, 2000),
                                                        }));
                                                        input.current?.focus();
                                                    }}
                                                >
                                                    <Emoji
                                                        value={icon}
                                                        size={32}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {panel === 'booking' && (
                                        <BookingPicker
                                            base={base}
                                            choose={(b) => {
                                                setBooking(b);
                                                setPanel(undefined);
                                            }}
                                        />
                                    )}
                                    <input
                                        ref={upload}
                                        hidden
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,application/pdf"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            e.target.value = '';
                                            if (!f) return;
                                            if (f.size > 5242880)
                                                return toast.error(
                                                    'Dimensione massima 5 MB.',
                                                );
                                            setFile(f);
                                        }}
                                    />
                                    <div className="flex items-center gap-4 py-1 text-muted-foreground">
                                        <button
                                            title="Emoji"
                                            aria-label="Emoji"
                                            onClick={() =>
                                                setPanel(
                                                    panel === 'emoji'
                                                        ? undefined
                                                        : 'emoji',
                                                )
                                            }
                                        >
                                            <SmilePlus size={19} />
                                        </button>
                                        <button
                                            title="Immagine o PDF fino a 5 MB"
                                            aria-label="Allega file"
                                            onClick={() =>
                                                upload.current?.click()
                                            }
                                        >
                                            <Paperclip size={18} />
                                        </button>
                                        <button
                                            className="flex items-center gap-1 text-xs"
                                            onClick={() =>
                                                setPanel(
                                                    panel === 'booking'
                                                        ? undefined
                                                        : 'booking',
                                                )
                                            }
                                        >
                                            <CalendarDays size={17} />
                                            Appuntamento
                                        </button>
                                    </div>
                                </div>
                                <form
                                    className="flex items-end gap-2 p-4 pt-2"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        void send();
                                    }}
                                >
                                    <textarea
                                        ref={input}
                                        aria-label="Messaggio"
                                        rows={2}
                                        placeholder="Scrivi un messaggio…"
                                        maxLength={2000}
                                        readOnly={busy}
                                        className="min-w-0 flex-1 resize-none rounded-xl border bg-muted/40 p-3 text-sm"
                                        value={drafts[peer] ?? ''}
                                        onChange={(e) =>
                                            setDrafts({
                                                ...drafts,
                                                [peer]: e.target.value,
                                            })
                                        }
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === 'Enter' &&
                                                !e.shiftKey &&
                                                !e.nativeEvent.isComposing
                                            ) {
                                                e.preventDefault();
                                                void send();
                                            }
                                        }}
                                    />
                                    <button
                                        aria-label="Invia"
                                        disabled={
                                            busy ||
                                            !(
                                                drafts[peer]?.trim() ||
                                                file ||
                                                booking
                                            )
                                        }
                                        className="rounded-xl bg-teal-700 p-3 text-white disabled:opacity-40"
                                    >
                                        <Send size={18} />
                                    </button>
                                </form>
                            </>
                        )}
                    </aside>,
                    document.body,
                )}
        </>
    );
}

function BookingPicker({
    base,
    choose,
}: {
    base: string;
    choose: (b: Booking) => void;
}) {
    const [day, setDay] = useState(() =>
        new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }),
    );
    const [items, setItems] = useState<Booking[]>();
    useEffect(() => {
        let cancelled = false;
        if (day)
            void request(base + '/appointments?day=' + day)
                .then((r) => r.json())
                .then((list) => {
                    if (!cancelled) setItems(list);
                })
                .catch(() => {
                    if (!cancelled)
                        toast.error('Impossibile caricare gli appuntamenti.');
                });
        return () => {
            cancelled = true;
        };
    }, [base, day]);
    return (
        <div className="rounded-xl bg-muted p-3 text-xs">
            <label>
                Scegli il giorno{' '}
                <input
                    type="date"
                    className="rounded-md bg-background p-2"
                    value={day}
                    onChange={(e) => {
                        setItems(undefined);
                        setDay(e.target.value);
                    }}
                />
            </label>
            <p className="my-2 text-muted-foreground">
                Dettagli visibili solo a chi ha accesso nel calendario.
            </p>
            <div className="max-h-28 overflow-y-auto">
                {items?.length === 0
                    ? 'Nessun appuntamento'
                    : items?.map((b) => (
                          <button
                              className="block w-full border-t py-2 text-left hover:underline"
                              key={b.id}
                              onClick={() => choose(b)}
                          >
                              {bookingLabel(b)}
                          </button>
                      ))}
            </div>
        </div>
    );
}

function Receipt({ read, group }: { read: boolean; group: boolean }) {
    const label = read
        ? group
            ? 'Letto da tutti i partecipanti'
            : 'Letto dal destinatario'
        : group
          ? 'Recapitato nella chat generale'
          : 'Recapitato';
    const Icon = read ? CheckCheck : Check;
    return (
        <span title={label} aria-label={label} role="img">
            <Icon size={16} strokeWidth={2.5} aria-hidden="true" />
        </span>
    );
}
