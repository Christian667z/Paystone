import type { InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-flame/70 focus:bg-white/[0.06] focus:ring-2 focus:ring-flame/20 disabled:cursor-not-allowed disabled:opacity-50";

export function Label({
  children,
  htmlFor,
  optional,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  optional?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-white/75", className)}
    >
      <span>{children}</span>
      {optional ? <span className="text-[11px] font-normal text-white/35">Optionnel</span> : null}
    </label>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
}

export function Input({ className, ...props }: InputProps) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
  ref?: Ref<HTMLSelectElement>;
}

export function Select({ className, wrapperClassName, children, ...props }: SelectProps) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select className={cn(inputClass, "appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
        aria-hidden="true"
      />
    </div>
  );
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-flame-400">
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function FormAlert({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-flame/30 bg-flame/[0.08] px-4 py-3 text-sm leading-snug text-flame-100"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-flame" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
