"use client";
import { clsx } from "clsx";
import { useRef } from "react";
import { CircleHelp, X } from "lucide-react";
import { Button, Heading } from "@/components/ui";

export function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button onClick={() => ref.current?.showModal()}>
        <CircleHelp size={17} />
        Как это работает
      </Button>
      <dialog
        ref={ref}
        className={clsx(
          "m-auto w-[min(90vw,480px)] overscroll-contain rounded-2xl bg-white p-7 text-ink shadow-paper",
          "[&_p]:mt-4 [&_p]:text-[15px] [&_p]:leading-relaxed",
          "motion-safe:transition-[opacity,translate,overlay,display] motion-safe:transition-discrete",
          "motion-safe:duration-200 ease-settle not-open:translate-y-2 not-open:opacity-0",
          "motion-safe:starting:open:translate-y-2 motion-safe:starting:open:opacity-0",
          "backdrop:bg-ink/35 motion-safe:backdrop:transition-opacity motion-safe:backdrop:duration-200",
          "motion-safe:starting:open:backdrop:opacity-0",
        )}
        aria-labelledby="help-title"
      >
        <div className="flex items-center justify-between gap-4">
          <Heading id="help-title">Как это работает</Heading>
          <Button
            variant="icon"
            aria-label="Закрыть"
            onClick={() => ref.current?.close()}
          >
            <X />
          </Button>
        </div>
        <p>
          Вставьте расшифровку встречи. Если есть имена участников, оставьте их
          перед репликами.
        </p>
        <p>
          Нажмите «Подвести итоги». Модель OpenAI выделит решения и поручения.
          Если срок или исполнитель не прозвучали, мы оставим их без указания.
        </p>
        <p>
          Нажмите на задачу, чтобы сверить её с цитатой. Перед отправкой команде
          проверьте результат — модель может ошибаться.
        </p>
        <p>
          Для обработки текст передаётся в Cloudflare Workers AI. Приложение не
          ведёт историю встреч. Не вставляйте конфиденциальные данные.
        </p>
      </dialog>
    </>
  );
}
