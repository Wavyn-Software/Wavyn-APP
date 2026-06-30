export default function OverlayLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <div className="overlay-root">{children}</div>;
}
