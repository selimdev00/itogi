import { clsx } from "clsx";
import { useId, type RefObject, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button, Heading } from "@/components/ui";

export function Dialog({
  ref,
  title,
  children,
  onClose,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  children: ReactNode;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className={clsx(
        "m-auto w-[min(92vw,510px)] max-h-[85dvh] overscroll-contain rounded-2xl bg-white p-5 sm:p-7 text-ink shadow-paper",
        "[&_p]:mt-4 [&_p]:text-[15px] [&_p]:leading-relaxed",
        "motion-safe:transition-[opacity,translate,overlay,display] motion-safe:transition-discrete",
        "motion-safe:duration-200 ease-settle not-open:translate-y-2 not-open:opacity-0",
        "motion-safe:starting:open:translate-y-2 motion-safe:starting:open:opacity-0",
        "backdrop:bg-ink/35 motion-safe:backdrop:transition-opacity motion-safe:backdrop:duration-200",
        "motion-safe:starting:open:backdrop:opacity-0",
      )}
      aria-labelledby={id}
    >
      <div className="flex items-center justify-between gap-4">
        <Heading id={id}>{title}</Heading>
        <Button
          variant="icon"
          aria-label="Закрыть"
          onClick={() => ref.current?.close()}
        >
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
