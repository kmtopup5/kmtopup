import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Control — KM TOPUP",
  description: "Session-protected order verification console.",
  manifest: "/api/cms/admin-manifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KM Admin",
  },
  robots: { index: false, follow: false },
};

export default function AdminControlPage() {
  return <AdminDashboard />;
}
