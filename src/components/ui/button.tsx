import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "flame-outline";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-flame text-black shadow-flame-sm hover:bg-[#ff6a24] active:bg-[#e04600]",
  secondary: "bg-white text-black hover:bg-white/90",
  outline: "border border-white/15 bg-white/[0.04] text-white hover:border-white/25 hover:bg-white/[0.08]",
  ghost: "text-white/70 hover:bg-white/[0.06] hover:text-white",
  danger:
    "border border-flame/35 bg-flame/[0.08] text-flame-300 hover:border-flame/60 hover:bg-flame/15 hover:text-flame-200",
  "flame-outline":
    "border border-flame/40 bg-flame/[0.06] text-flame-300 hover:border-flame/70 hover:bg-flame/15 hover:text-flame-200",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[15px]",
  icon: "h-10 w-10",
  "icon-sm": "h-8 w-8",
};

export function buttonVariants(
  options: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {},
): string {
  const { variant = "primary", size = "md", className } = options;
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ className, variant = "primary", size = "md", type = "button", ref, ...props }: ButtonProps) {
  return <button ref={ref} type={type} className={buttonVariants({ variant, size, className })} {...props} />;
}
