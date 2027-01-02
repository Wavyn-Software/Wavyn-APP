// src/routes/settings/page.tsx

import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import { Switch } from "@wavyn/core/components/Panel/Fields";
import TimeInput from "@wavyn/core/components/ui/TimeInput";

import LegalLinks from "@wavyn/core/components/Update/LegalLinks";
import ProjectLinks from "@wavyn/core/components/Update/ProjectLinks";
import UpdateLinks from "@wavyn/core/components/Update/UpdateLinks";
import ConfirmModal from "@wavyn/core/components/ui/ConfirmModal";
import LanguageSelect from "@wavyn/core/components/ui/LanguageSelect";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import StableLabel from "@wavyn/core/components/ui/StableLabel";
import { t } from "@wavyn/core/i18n";
import { useToast } from "@wavyn/core/toast/ToastContext";
import { Download, Upload } from "lucide-react";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { AppConfig } from "@/config/app";
import ProgramsList from "@/components/Settings/ProgramsList";
import useSettings from "@/hooks/useSettings";
import { TUTORIALS } from "@/lib/tutorials";
import { SettingsKey } from "@/shared/settings/SettingsKey";

const TOGGLES = [
    {
        key: SettingsKey.AUTO_START,
        get title() {
            return t("app.settings.startWithWindows");
        },
        get description() {
            return t("app.settings.startsTheApplicationAutomaticallyWhenWindows");
        }
    },
    {
        key: SettingsKey.AUTO_OPEN_BROWSER,
        get title() {
            return t("app.settings.openTheWindowOnStartup");
        },
        get description() {
            return t("app.settings.opensTheApplicationWindowAutomaticallyOn");
        }
    },
    {
        key: SettingsKey.AUTO_DOWNLOAD_UPDATES,
        get title() {
            return t("update.autoDownload");
        },
        get description() {
            return t("update.autoDownloadDescription");
        }
    },
    {
        key: SettingsKey.UPDATE_ON_START,
        get title() {
            return t("update.updateOnStart");
        },
        get description() {
            return t("update.updateOnStartDescription");
        }
    },
    {
        key: SettingsKey.SHARE_MODERATION_LOG,
        get title() {
            return t("app.settings.shareTheModerationHistory");
        },
        get description() {
            return t("app.settings.whatHappensOnYourChannelAlso");
        }
    },
    {
        key: SettingsKey.SEND_ERRORS,
        get title() {
            return t("settings.sendErrors");
        },
        get description() {
            return t("settings.sendErrorsDescription");
        }
    }
];

interface SettingsSectionProps {
    eyebrow: string;
    title: string;
    /** Cómo la encuentran los pasos del tutorial. */
    tutorial?: string;
    children: ReactNode;
}

function SettingsSection({ eyebrow, title, tutorial, children }: Readonly<SettingsSectionProps>) {
    return (
        <section
            className="settings-page-settings"
            data-tutorial={tutorial}
        >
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
                throw new Error(t("app.settings.couldntExportTheStorage"));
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
                title: t("app.settings.storageExported"),
                message: t("app.settings.theBackupHasBeenDownloadedSuccessfully", { fileName })
            });
        } catch (exception) {
            console.error("[Settings] Error exportando almacenamiento:", exception);

            error({
                title: t("app.settings.exportError"),
                message: exception instanceof Error ? exception.message : t("app.settings.couldntExportTheStorage")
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
                title: t("app.settings.invalidFile"),
                message: t("app.settings.theSelectedFileMustBeA")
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
                throw new Error(data.error ?? t("app.settings.couldntImportTheStorage"));
            }

            const channel = new BroadcastChannel("wavyn-app");

            channel.postMessage({
                type: "reload"
            });

            channel.close();

            success({
                title: t("app.settings.storageImported"),
                message: t("app.settings.theBackupHasBeenRestoredSuccessfully")
            });
        } catch (exception) {
            console.error("[Settings] Error importando almacenamiento:", exception);

            error({
                title: t("app.settings.importError"),
                message: exception instanceof Error ? exception.message : t("app.settings.couldntImportTheStorage")
            });
        } finally {
            setStorageImporting(false);
            setImportFile(null);
        }
    }

    return (
        <main className="settings-page">
            <PageHeader
                title={t("app.getMetadata.settings")}
                subtitle={t("app.getMetadata.setHowTheApplicationBehaves")}
                tutorial={TUTORIALS.settings}
                tutorialReady={!settingsLoading}
            />

            <div className="settings-page-workspace">
                <div className="settings-page-column">
                    <SettingsSection
                        eyebrow={t("app.connectionsOverview.application")}
                        title={t("app.settings.generalSettings")}
                        tutorial="general"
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

                        <SettingsOption
                            title={t("app.settings.language")}
                            description={t("app.settings.languageDescription")}
                        >
                            <LanguageSelect />
                        </SettingsOption>
                    </SettingsSection>

                    <SettingsSection
                        eyebrow={t("app.getMetadata.alerts")}
                        title={t("app.settings.playback")}
                    >
                        <SettingsOption
                            title={t("app.settings.resumeWhenTheStreamStarts")}
                            description={t("app.settings.secondsOfStreamOnTwitchOr")}
                        >
                            <div className="settings-option-number">
                                <TimeInput
                                    label={t("app.settings.resumeWhenTheStreamStarts")}
                                    value={Number(settings[SettingsKey.ALERTS_AUTO_RESUME_SECONDS]) || 0}
                                    disabled={settingsLoading}
                                    onChange={seconds =>
                                        changeSetting(SettingsKey.ALERTS_AUTO_RESUME_SECONDS, String(seconds ?? 0))
                                    }
                                />
                            </div>
                        </SettingsOption>
                    </SettingsSection>

                    <SettingsSection
                        eyebrow={t("app.settings.data")}
                        title={t("app.settings.storage")}
                        tutorial="storage"
                    >
                        <SettingsOption
                            title={t("app.settings.exportStorage")}
                            description={t("app.settings.exportsTheWavynAPPDataFolder")}
                        >
                            <button
                                type="button"
                                className="panel-button"
                                disabled={storageExporting || storageImporting}
                                onClick={exportStorage}
                            >
                                <StableLabel
                                    icon={<Download size={14} />}
                                    options={[t("app.settings.export"), t("app.settings.exporting")]}
                                    current={storageExporting ? 1 : 0}
                                />
                            </button>
                        </SettingsOption>

                        <SettingsOption
                            title={t("app.settings.importStorage")}
                            description={t("app.settings.restoresAWavynAPPZIPBackup")}
                        >
                            <button
                                type="button"
                                className="panel-button"
                                disabled={storageExporting || storageImporting}
                                onClick={selectImportFile}
                            >
                                <StableLabel
                                    icon={<Upload size={14} />}
                                    options={[t("app.settings.import"), t("app.settings.importing")]}
                                    current={storageImporting ? 1 : 0}
                                />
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

                <div className="settings-page-column">
                    <SettingsSection
                        eyebrow="Streaming"
                        title={t("app.programs.title")}
                        tutorial="programs"
                    >
                        <ProgramsList />
                    </SettingsSection>
                </div>

                <SettingsSection
                    eyebrow={t("app.connectionsOverview.application")}
                    title={t("app.settings.version")}
                >
                    <UpdateLinks version={AppConfig.version} />
                </SettingsSection>

                <SettingsSection
                    eyebrow="GitHub"
                    title={t("project.title")}
                >
                    <ProjectLinks
                        repository="Wavyn-APP"
                        version={AppConfig.version}
                    />
                </SettingsSection>

                <SettingsSection
                    eyebrow="Wavyn Software"
                    title={t("legal.title")}
                >
                    <LegalLinks repository="Wavyn-APP" />
                </SettingsSection>
            </div>

            <ConfirmModal
                open={importModalOpen}
                title={t("app.settings.importStorage")}
                message={
                    importFile
                        ? t("app.settings.importingWillOverwriteTheCurrentWavyn", { name: importFile.name })
                        : t("app.settings.theImportWillOverwriteTheCurrent")
                }
                confirmText={t("app.settings.import")}
                confirmIcon={Upload}
                cancelText={t("common.cancel")}
                loadingText={t("app.settings.importing")}
                loading={storageImporting}
                onConfirm={confirmImport}
                onCancel={cancelImport}
            />
        </main>
    );
}
