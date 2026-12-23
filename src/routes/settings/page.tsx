// src/routes/settings/page.tsx

import { Download, Upload } from "lucide-react";
import { type ReactNode, useCallback, useRef, useState } from "react";

import ConfirmModal from "@wavyn/core/components/ui/ConfirmModal";
import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import { Switch, UnitNumberInput } from "@wavyn/core/components/Panel/Fields";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import { useToast } from "@wavyn/core/toast/ToastContext";

import useSettings from "@/hooks/useSettings";

import { SettingsKey } from "@/shared/settings/SettingsKey";

const TOGGLES = [
    {
        key: SettingsKey.AUTO_START,
        title: "Iniciar con Windows",
        description: "Inicia automáticamente la aplicación cuando se inicia Windows."
    },
    {
        key: SettingsKey.AUTO_OPEN_BROWSER,
        title: "Abrir la ventana al iniciar",
        description: "Abre automáticamente la ventana de la aplicación al iniciar."
    },
    {
        key: SettingsKey.SHARE_MODERATION_LOG,
        title: "Compartir el historial de moderación",
        description: "Lo que pasa en tu canal llega también al historial de tus moderadores en Wavyn - Moderation, aunque no tengan la aplicación abierta."
    }
];

function SettingsSection({ eyebrow, title, children }: Readonly<{ eyebrow: string; title: string; children: ReactNode }>) {
    return (
        <section className="settings-page-settings">
            <div className="settings-page-sectionHeader">
                <div>
                    <span className="settings-page-sectionEyebrow">{eyebrow}</span>

                    <h2>{title}</h2>
                </div>
            </div>

            <div className="settings-panel">{children}</div>
        </section>
    );
}

function SettingsOption({ title, description, children }: Readonly<{ title: string; description: string; children: ReactNode }>) {
    return (
        <div className="settings-option">
            <div className="settings-option-content">
                <strong>{title}</strong>

                <small>{description}</small>
            </div>

            {children}
        </div>
    );
}

export default function SettingsPage() {
    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

    const [storageExporting, setStorageExporting] = useState(false);
    const [storageImporting, setStorageImporting] = useState(false);

    const [importFile, setImportFile] = useState<File | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);

    const importInputRef = useRef<HTMLInputElement>(null);

    const { success, error } = useToast();

    const changeSetting = useCallback(
        (key: string, value: string) => {
            setSettings(current => {
                if (current[key] === value) {
                    return current;
                }

                return {
                    ...current,
                    [key]: value
                };
            });
        },
        [setSettings]
    );

    async function exportStorage() {
        if (storageExporting) {
            return;
        }

        setStorageExporting(true);

        try {
            const response = await fetch("/api/storage");

            if (!response.ok) {
                throw new Error("No se ha podido exportar el almacenamiento.");
            }

            const blob = await response.blob();

            const contentDisposition = response.headers.get("Content-Disposition");

            const fileNameMatch = contentDisposition?.match(/filename="([^"]+)"/);

            const fileName = fileNameMatch?.[1] ?? "Wavyn-APP-backup.zip";

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;
            link.download = fileName;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);

            success({
                title: "Almacenamiento exportado",
                message: `La copia de seguridad ${fileName} se ha descargado correctamente.`
            });
        } catch (exception) {
            console.error("[Settings] Error exportando almacenamiento:", exception);

            error({
                title: "Error al exportar",
                message: exception instanceof Error ? exception.message : "No se ha podido exportar el almacenamiento."
            });
        } finally {
            setStorageExporting(false);
        }
    }

    function selectImportFile() {
        if (storageImporting || storageExporting) {
            return;
        }

        importInputRef.current?.click();
    }

    function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];

        event.target.value = "";

        if (!file) {
            return;
        }

        if (!file.name.toLowerCase().endsWith(".zip")) {
            error({
                title: "Archivo no válido",
                message: "El archivo seleccionado debe ser un ZIP."
            });

            return;
        }

        setImportFile(file);
        setImportModalOpen(true);
    }

    function cancelImport() {
        if (storageImporting) {
            return;
        }

        setImportModalOpen(false);
        setImportFile(null);
    }

    async function confirmImport() {
        if (!importFile || storageImporting) {
            return;
        }

        setImportModalOpen(false);
        setStorageImporting(true);

        try {
            const formData = new FormData();

            formData.append("file", importFile);

            const response = await fetch("/api/storage", {
                method: "POST",
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se ha podido importar el almacenamiento.");
            }

            const channel = new BroadcastChannel("wavyn-app");

            channel.postMessage({
                type: "reload"
            });

            channel.close();

            success({
                title: "Almacenamiento importado",
                message: "La copia de seguridad se ha restaurado correctamente."
            });
        } catch (exception) {
            console.error("[Settings] Error importando almacenamiento:", exception);

            error({
                title: "Error al importar",
                message: exception instanceof Error ? exception.message : "No se ha podido importar el almacenamiento."
            });
        } finally {
            setStorageImporting(false);
            setImportFile(null);
        }
    }

    return (
        <main className="settings-page">
            <PageHeader
                title="Configuración"
                subtitle="Configura el comportamiento de la aplicación."
            />

            <div className="settings-page-workspace">
                <SettingsSection
                    eyebrow="Aplicación"
                    title="Configuración general"
                >
                    {settingsLoading ? (
                        <SkeletonList
                            count={TOGGLES.length}
                            height={60}
                        />
                    ) : (
                        TOGGLES.map(toggle => (
                            <SettingsOption
                                key={toggle.key}
                                title={toggle.title}
                                description={toggle.description}
                            >
                                <Switch
                                    checked={settings[toggle.key] === "true"}
                                    disabled={settingsSaving}
                                    onChange={checked => changeSetting(toggle.key, String(checked))}
                                />
                            </SettingsOption>
                        ))
                    )}
                </SettingsSection>

                <SettingsSection
                    eyebrow="Alertas"
                    title="Reproducción"
                >
                    <SettingsOption
                        title="Reanudar al empezar el directo"
                        description="Segundos de directo (en Twitch o Kick, desde el que empezó antes) tras los que las alertas pausadas empiezan a reproducirse solas, una vez por directo. Con 0 no se reanudan solas."
                    >
                        <div className="settings-option-number">
                            <UnitNumberInput
                                unit="s"
                                min={0}
                                step={30}
                                value={Number(settings[SettingsKey.ALERTS_AUTO_RESUME_SECONDS]) || 0}
                                disabled={settingsLoading}
                                onChange={seconds =>
                                    changeSetting(
                                        SettingsKey.ALERTS_AUTO_RESUME_SECONDS,
                                        String(Math.max(0, Math.round(seconds) || 0))
                                    )
                                }
                            />
                        </div>
                    </SettingsOption>
                </SettingsSection>

                <SettingsSection
                    eyebrow="Datos"
                    title="Almacenamiento"
                >
                    <SettingsOption
                        title="Exportar almacenamiento"
                        description="Exporta la carpeta de datos de Wavyn - APP a un archivo ZIP para realizar una copia de seguridad."
                    >
                        <button
                            type="button"
                            className="panel-button"
                            disabled={storageExporting || storageImporting}
                            onClick={exportStorage}
                        >
                            <Download size={14} />

                            {storageExporting ? "Exportando..." : "Exportar"}
                        </button>
                    </SettingsOption>

                    <SettingsOption
                        title="Importar almacenamiento"
                        description="Restaura una copia de seguridad ZIP de Wavyn - APP. Los datos actuales serán sobrescritos."
                    >
                        <button
                            type="button"
                            className="panel-button"
                            disabled={storageExporting || storageImporting}
                            onClick={selectImportFile}
                        >
                            <Upload size={14} />

                            {storageImporting ? "Importando..." : "Importar"}
                        </button>

                        <input
                            ref={importInputRef}
                            type="file"
                            accept=".zip,application/zip"
                            hidden
                            onChange={handleImportFile}
                        />
                    </SettingsOption>
                </SettingsSection>
            </div>

            <ConfirmModal
                open={importModalOpen}
                title="Importar almacenamiento"
                message={
                    importFile
                        ? `La importación de "${importFile.name}" sobrescribirá los datos actuales de Wavyn - APP. Se recomienda realizar una exportación antes de continuar. ¿Quieres continuar?`
                        : "La importación sobrescribirá los datos actuales de Wavyn - APP. ¿Quieres continuar?"
                }
                confirmText="Importar"
                cancelText="Cancelar"
                loadingText="Importando..."
                loading={storageImporting}
                onConfirm={confirmImport}
                onCancel={cancelImport}
            />
        </main>
    );
}
