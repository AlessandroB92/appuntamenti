export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <span className={className} aria-hidden="true">
            <img className="h-full w-auto dark:hidden" src="/logo.svg" alt="" />
            <img
                className="hidden h-full w-auto dark:block"
                src="/logo-dark.svg"
                alt=""
            />
        </span>
    );
}
