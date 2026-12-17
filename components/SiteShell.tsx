"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isReaderRoute = pathname.startsWith("/read/");

  if (isReaderRoute) {
    return <div className="min-h-screen bg-background">{children}</div>;
  }

  return (
    <div className="page-canvas">
      <Navbar />
      <main className="flex-1">{children}</main>
      <div className="page-content">
        <Footer />
      </div>
    </div>
  );
}
