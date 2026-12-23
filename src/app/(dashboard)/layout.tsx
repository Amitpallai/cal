
import { Suspense } from "react";
import Sidebar from "@/components/dashboard/sidebar";
import DashboardHeader from "@/components/dashboard/header";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-background md:flex">
      <Suspense
        fallback={
          <aside className="hidden h-screen w-[240px] shrink-0 border-r bg-background md:block" />
        }
      >
        <Sidebar />
      </Suspense>

      <div className="min-w-0 flex-1">
        <Suspense fallback={<div className="h-[60px] border-b" />}>
          <DashboardHeader />
        </Suspense>

        <main className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
