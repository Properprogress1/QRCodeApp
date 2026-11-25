import type { Metadata } from "next";
import { connection } from "next/server";
import { ThemePreference } from "@/components/theme-preference";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "QRPay", template: "%s · QRPay" },
  description: "A workspace for simulated QR payments.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemePreference />
        {children}
      </body>
    </html>
  );
}
