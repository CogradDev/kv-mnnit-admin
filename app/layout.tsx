import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";

const geist = Geist({ subsets: ["latin"] });

const SOURCE = process.env.NEXT_PUBLIC_SOURCE || "IHFC";

export const metadata: Metadata = {
  title: `KV Teacher Training — ${SOURCE} Admin`,
  description: `Read-only admin panel for ${SOURCE}`,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${geist.className} bg-gray-50 min-h-screen`}>
        <div className="flex">
          <Sidebar />
          <main className="flex-1 min-h-screen overflow-auto">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
