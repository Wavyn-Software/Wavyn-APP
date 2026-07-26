// shared/socket/MessageType.ts
export enum MessageType {
    // Dashboard
    DashboardFollow = "dashboard.follow",
    DashboardSubscribe = "dashboard.subscribe",
    DashboardRaid = "dashboard.raid",
    DashboardDonation = "dashboard.donation",
    DashboardCheer = "dashboard.cheer",
    DashboardGiftedSubscription = "dashboard.subscribe.gifted",

    // Alertas
    AlertShow = "alert.show",
    AlertEnd = "alert.end",
    AlertsUpdated = "alerts.updated"
}
