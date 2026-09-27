// src/app/layout.tsx

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { Geist, Geist_Mono } from "next/font/google";

import "@/styles/main.scss";

import AppReloadListener from "@/components/AppReloadListener/AppReloadListener";
import { ToastProvider } from "@/contexts/ToastContext";
import AlertProvider from "@/core/alerts/AlertProvider";
import SocketProvider from "@/core/socket/SocketProvider";

import getMetadata from "@/lib/getMetadata";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"]
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"]
});

export default function RootLayout({
    children
}: Readonly<{
    children: React.ReactNode;
}>) {
    const pathname = usePathname();

    useEffect(() => {
        const appMetadata = getMetadata(pathname);

        document.title = appMetadata.title;

        let description = document.querySelector('meta[name="description"]');

        if (!description) {
            description = document.createElement("meta");

            description.setAttribute("name", "description");

            document.head.appendChild(description);
        }

        description.setAttribute("content", appMetadata.description);

        let icon = document.querySelector('link[rel="icon"]');

        if (!icon) {
            icon = document.createElement("link");

            icon.setAttribute("rel", "icon");

            document.head.appendChild(icon);
        }

        icon.setAttribute("href", "/OBS-Streaming.png");
    }, [pathname]);

    return (
        <html
            lang="es"
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full flex flex-col">
                <AppReloadListener />

                <AlertProvider>
                    <SocketProvider>
                        <ToastProvider>{children}</ToastProvider>
                    </SocketProvider>
                </AlertProvider>
            </body>
        </html>
    );
}
