export default function AppLogo() {
    return (
        <>
            <img src="/logo.svg" alt="" className="size-9 shrink-0" />
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="truncate leading-tight font-semibold">
                    Gestione appuntamenti
                </span>
                <span className="mt-0.5 truncate text-xs text-sidebar-foreground/60">
                    Pannello di controllo
                </span>
            </div>
        </>
    );
}
