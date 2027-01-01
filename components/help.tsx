"use client";
import { Dialog } from "@/components/dialog";
import { useRef } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui";

export function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        aria-label="Как это работает"
        className="justify-center max-sm:w-10"
        onClick={() => ref.current?.showModal()}
      >
        <CircleHelp size={17} />
        <span className="hidden sm:inline">Как это работает</span>
      </Button>
      <Dialog ref={ref} title="Как это работает">
        <p>
          Вставьте расшифровку встречи. Если есть имена участников, оставьте их
          перед репликами.
        </p>
        <p>
          Нажмите «Подвести итоги». Модель OpenAI выделит решения и поручения.
          Если срок или исполнитель не прозвучали, мы оставим их без указания.
        </p>
        <p>
          Откройте задачу, чтобы увидеть цитаты и изменения. Спорные варианты
          собраны в разделе «Нужно уточнить». Перед отправкой команде проверьте
          результат — модель может ошибаться.
        </p>
        <p>
          Для обработки текст передаётся в Cloudflare Workers AI. В этом
          браузере остаются тексты и итоги последних десяти встреч. Их можно
          удалить в разделе «История». Не вставляйте конфиденциальные данные.
        </p>
      </Dialog>
    </>
  );
}
