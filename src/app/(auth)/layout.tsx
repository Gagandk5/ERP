import Link from "next/link";
import { Building2 } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Building2 className="size-4" />
        </div>
        <Link
          href="/"
          className="text-xl font-semibold tracking-tight text-foreground"
        >
          UniERP
        </Link>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
