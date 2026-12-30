import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";

const styles = {
  quiet: "text-muted hover:text-accent",
  link: "text-accent hover:underline underline-offset-4",
  icon: "relative w-10 shrink-0 justify-center rounded-xl text-muted hover:bg-quote hover:text-accent",
  primary:
    "group/submit relative min-h-12.5 justify-center gap-4 overflow-hidden rounded-[10px] bg-accent px-5 py-3 text-[15px] font-bold text-white enabled:hover:bg-deep disabled:bg-deep [&_svg]:size-5",
};
type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof styles };

export function Button({
  variant = "quiet",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const size =
    variant === "primary"
      ? ""
      : "min-h-10 gap-1.5 text-[13px] leading-snug font-[650] sm:gap-2 sm:text-sm [&_svg]:size-4.25";
  return (
    <button
      type={type}
      className={clsx(
        "inline-flex items-center motion-safe:enabled:active:scale-[.975]",
        "motion-safe:transition-[color,background-color,scale] motion-safe:duration-200 ease-settle",
        variant !== "primary" &&
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline disabled:hover:text-muted",
        size,
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function SubmitButton({
  pending,
  busyLabel,
  children,
}: {
  pending: boolean;
  busyLabel: string;
  children: ReactNode;
}) {
  return (
    <Button
      variant="primary"
      type="submit"
      disabled={pending}
      aria-live="polite"
    >
      {pending ? (
        <>
          <LoaderCircle className="motion-safe:animate-spin" />
          {busyLabel}
          <span
            aria-hidden
            className="absolute bottom-0 left-0 h-0.5 w-1/3 bg-selection motion-safe:animate-scan motion-reduce:hidden"
          />
        </>
      ) : (
        <>
          {children}
          <ArrowRight className="motion-safe:transition-transform motion-safe:group-hover/submit:translate-x-1" />
        </>
      )}
    </Button>
  );
}

export function Heading(props: ComponentProps<"h2">) {
  return (
    <h2
      className="text-balance font-serif text-[23px] leading-tight tracking-[-.035em] sm:text-[28px]"
      {...props}
    />
  );
}

export function Expand({
  open,
  children,
  id,
}: {
  open: boolean;
  children: ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      inert={!open}
      className={clsx(
        "grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-250 ease-settle",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-clip">{children}</div>
    </div>
  );
}

export function Notice({ message }: { message: string }) {
  return (
    <div
      id="hint"
      role="status"
      className="empty:hidden rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-error not-empty:mt-3 motion-safe:not-empty:animate-enter"
    >
      {message}
    </div>
  );
}
