import type { Metadata } from "next";
import "./globals.css";

// Updated Metadata to reflect the new local Audit system
export const metadata: Metadata = {
  title: "Nutrition Audit Dashboard",
  description: "Local SQLite Audit System for Nutrition & Workout Data",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      {/* ADD suppressHydrationWarning HERE */}
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}