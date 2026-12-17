export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
      <div className="mt-6">{children}</div>
    </main>
  );
}

export function Input({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input
        {...rest}
        className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 focus:border-cobalt focus:outline-none"
      />
    </label>
  );
}

export function SubmitButton({ children, pending }: { children: React.ReactNode; pending?: boolean }) {
  return (
    <button
      disabled={pending}
      className="w-full rounded-2xl bg-cobalt py-3.5 font-semibold text-white hover:bg-cobalt-deep disabled:opacity-60"
    >
      {pending ? "Kuting…" : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">
      {message}
    </p>
  );
}
