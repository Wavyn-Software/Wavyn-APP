// shared/socket/MessageType.ts

export enum MessageType {
    // Dashboard
    DashboardFollow = "dashboard.follow",
    DashboardSubscribe = "dashboard.subscribe",
    DashboardRaid = "dashboard.raid",
    DashboardDonation = "dashboard.donation",
    DashboardCheer = "dashboard.cheer",
    DashboardGiftedSubscription = "dashboard.subscribe-gifted",
    DashboardPrimeSubscription = "dashboard.subscribe-prime",

    // Alertas
    AlertShow = "alert.show",
    AlertEnd = "alert.end",
    AlertsUpdated = "alerts.updated",

    // Scheduler
    AlertSchedulerPause = "alert.scheduler.pause",
    AlertSchedulerResume = "alert.scheduler.resume",
    AlertSchedulerStatus = "alert.scheduler.status",
    AlertSchedulerGetStatus = "alert.scheduler.get-status",

    // Event
    EventSettingsUpdated = "event.settings.updated",

    // Status
    ApplicationGetStatus = "application.get-status",
    ApplicationStatus = "application.status"
}
