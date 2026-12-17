import { telegramDm } from "@/lib/contact";

const plane = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M21.4 3.6 2.9 10.7c-1 .4-1 1.1-.2 1.3l4.7 1.5 1.8 5.6c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.2-2.1 4.6 3.4c.8.5 1.5.2 1.7-.8l3-14.3c.3-1.2-.4-1.7-1-1.4ZM8.5 13.3l9.9-6.2c.5-.3.9-.1.5.2l-8.1 7.3-.3 3.4-2-4.7Z" />
  </svg>
);

type Props = {
  message?: string;
  label?: string;
  variant?: "solid" | "outline" | "header";
  className?: string;
};

export async function ContactButton({ message, label = "Admin bilan bog'lanish", variant = "solid", className = "" }: Props) {
  const href = await telegramDm(message);
  if (!href) return null;
  const styles = {
    solid: "h-14 rounded-2xl bg-[#229ed9] px-6 text-base text-white hover:bg-[#1b86b9]",
    outline: "h-14 rounded-2xl border-2 border-ink px-6 text-base text-ink hover:bg-ink hover:text-white",
    header: "h-10 rounded-full bg-[#229ed9] px-3 text-sm text-white hover:bg-[#1b86b9] sm:px-4",
  }[variant];
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className={`inline-flex items-center justify-center gap-2 font-semibold ${styles} ${className}`}
    >
      {plane}
      <span className={variant === "header" ? "hidden md:inline" : ""}>{label}</span>
    </a>
  );
}
