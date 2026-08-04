// src/components/Settings/SettingsSection.tsx

interface Props {
    title: string;

    description?: string;

    children: React.ReactNode;
}

export default function SettingsSection({ title, description, children }: Readonly<Props>) {
    return (
        <section className="settings-section">
            <header className="settings-section-header">
                <h2>{title}</h2>

                {description && <p>{description}</p>}
            </header>

            <div className="settings-section-content">{children}</div>
        </section>
    );
}
