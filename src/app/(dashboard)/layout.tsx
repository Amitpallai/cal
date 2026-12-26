import { Suspense } from "react";
import Sidebar from "@/components/dashboard/sidebar";
import DashboardHeader from "@/components/dashboard/header";

export default function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh bg-muted/30 md:flex">
      <Suspense
        fallback={
          <aside className="hidden h-dvh w-[72px] shrink-0 border-r bg-background md:block lg:w-60" />
        }
      >
        <Sidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
         
        <main className="mx-auto w-full min-w-0 max-w-[1400px] flex-1 pb-[env(safe-area-inset-bottom)]">
          {children}
        </main>
      </div>
    </div>
  );
}