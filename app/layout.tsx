import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kilkari The Education Point",
  description: "School administration and financial overview",
  icons: { icon: "/logo.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.3.0/css/all.min.css"
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
