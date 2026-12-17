import type { Metadata } from "next";
import { Suspense } from "react";
import AdminDashboard from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Dasbor Admin",
  description:
    "Panel pengelola DiKOMIK untuk upload & edit komik, chapter, serta moderasi.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="page-content py-16 text-center text-sm text-white/60">
          Memuat Dasbor Admin...
        </div>
      }
    >
      <AdminDashboard />
    </Suspense>
  );
}
