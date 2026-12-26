import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold-outline";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-night-deep disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-gold text-night-deep shadow-gold-sm hover:bg-[#e7d6b3] active:bg-[#c9ad74]",
  secondary: "bg-ivory text-night-deep hover:bg-ivory/90",
  outline: "border border-ivory/15 bg-ivory/[0.04] text-ivory hover:border-ivory/25 hover:bg-ivory/[0.08]",
  ghost: "text-ivory/70 hover:bg-ivory/[0.06] hover:text-ivory",
  danger:
    "border border-gold/35 bg-gold/[0.08] text-gold-300 hover:border-gold/60 hover:bg-gold/15 hover:text-gold-200",
  "gold-outline":
    "border border-gold/40 bg-gold/[0.06] text-gold-300 hover:border-gold/70 hover:bg-gold/15 hover:text-gold-200",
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
