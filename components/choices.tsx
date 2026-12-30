import { useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui";
import type { useMeeting } from "@/hooks/use-meeting";

export type Model = ReturnType<typeof useMeeting>;

type Confirmation = {
  question: string;
  label: string;
  action: () => void;
};

export function useChoices(model: Model) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  function choose(action: () => void) {
    if (model.pending) return;
    function open() {
      ref.current?.close();
      action();
    }
    if (model.dirty)
      setConfirm({
        question: "Заменить текущий текст? Он ещё не сохранён в истории.",
        label: "Заменить",
        action: open,
      });
    else open();
  }
  function dialog(title: string, rows: ReactNode) {
    return (
      <Dialog ref={ref} title={title} onClose={() => setConfirm(null)}>
        {confirm ? (
          <div>
            <p role="alert">{confirm.question}</p>
            <div className="mt-5 flex items-center justify-end gap-6">
              <Button onClick={() => setConfirm(null)}>Отмена</Button>
              <Button
                variant="primary"
                onClick={() => {
                  confirm.action();
                  setConfirm(null);
                }}
              >
                {confirm.label}
              </Button>
            </div>
          </div>
        ) : (
          rows
        )}
      </Dialog>
    );
  }
  return { choose, dialog, setConfirm, show: () => ref.current?.showModal() };
}

export function Examples({ model }: { model: Model }) {
  const { choose, dialog, show } = useChoices(model);
  return (
    <>
      <Button
        variant="link"
        aria-haspopup="dialog"
        disabled={model.pending}
        onClick={show}
      >
        <BookOpen className="max-sm:hidden" />
        {model.text || model.undo ? "Примеры" : "Вставить пример"}
      </Button>
      {dialog(
        "Примеры встреч",
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {model.samples.map(({ size, title, text }) => (
            <li key={size}>
              <button
                type="button"
                onClick={() => choose(() => model.replace(text))}
                className="group flex w-full items-center justify-between gap-2 py-4 text-left hover:text-accent"
              >
                <span>
                  <span className="block font-bold">{size}</span>
                  <span className="mt-1 block text-sm text-muted">{title}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted sm:text-sm">
                  {text.length.toLocaleString("ru")} зн.
                  <ChevronRight
                    size={17}
                    className="text-accent motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>,
      )}
    </>
  );
}
