import type { Metadata } from "next";
import { AdminDashboard } from "./dashboard";

export const metadata: Metadata = {
  title: "Marketplace admin | KeyDistrict",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
