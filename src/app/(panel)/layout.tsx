export default function PanelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <div className="panel-root">{children}</div>;
}
