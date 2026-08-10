import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { ProjectProvider } from "@/components/providers/project-provider";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <ProjectProvider>
      <div className="min-h-screen bg-slate-50/80">
        <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
          <AppSidebar />
        </div>
        <div className="lg:pl-72">
          <Topbar />
          <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </ProjectProvider>
  );
}
