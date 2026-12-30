import { clsx } from "clsx";
import { useState } from "react";
import {
  BookOpen,
  Clipboard,
  CornerDownLeft,
  FileText,
  LockKeyhole,
  RotateCcw,
  X,
} from "lucide-react";
import { Button, Notice, SubmitButton } from "@/components/ui";
import { EMPTY, LIMIT, LONG } from "@/lib/meeting";
import { SAMPLE } from "@/lib/client";
import type { useMeeting } from "@/hooks/use-meeting";

const count = new Intl.NumberFormat("ru");
type Model = ReturnType<typeof useMeeting>;

function Toolbar({
  text,
  pending,
  undo,
  replace,
}: Pick<Model, "text" | "pending" | "undo" | "replace">) {
  return (
    <div className="flex items-center justify-between gap-1.5 border-b border-line px-4 py-2.5 sm:px-6.5 sm:py-3">
      <label
        htmlFor="transcript"
        className="inline-flex items-center gap-2 text-sm font-[750] sm:text-[15px]"
      >
        <FileText size={17} className="hidden text-muted sm:block" />
        Текст встречи
      </label>
      {text ? (
        <Button disabled={pending} onClick={() => replace("")}>
          <X />
          Очистить
        </Button>
      ) : undo ? (
        <Button onClick={() => replace(undo)}>
          <RotateCcw />
          Вернуть текст
        </Button>
      ) : (
        <Button variant="link" onClick={() => replace(SAMPLE)}>
          <BookOpen />
          Вставить пример
        </Button>
      )}
    </div>
  );
}

export function Editor({ model }: { model: Model }) {
  const { text, editor, edit, submit, pending, error, result } = model;
  const [pasteHint, setPasteHint] = useState(false);
  const over = text.length > LIMIT;
  const invalid = over || error === EMPTY;
  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
      if (!value) throw new Error();
      if (editor.current && !editor.current.value) model.replace(value);
    } catch {
      setPasteHint(true);
      editor.current?.focus();
    }
  }
  return (
    <form
      className={clsx("min-w-0", result ? "lg:sticky lg:top-5" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="overflow-clip rounded-2xl bg-white shadow-paper">
        <Toolbar
          text={text}
          pending={pending}
          undo={model.undo}
          replace={model.replace}
        />
        <div className="relative pr-2 after:pointer-events-none after:absolute after:inset-y-0 after:left-4 after:w-px after:bg-[#50b6a48c] sm:pr-3 sm:after:left-6.5">
          <textarea
            id="transcript"
            name="transcript"
            ref={editor}
            spellCheck={false}
            autoComplete="off"
            readOnly={pending}
            className={clsx(
              "block min-h-45 w-full resize-y bg-ruled bg-local bg-position-[0_17px] py-5 pr-1 pl-7 text-base",
              "leading-8 outline-none placeholder:text-muted [scrollbar-width:thin] sm:pr-4 sm:pl-11",
              "sm:text-[17px] sm:leading-8 motion-safe:not-active:transition-[height]",
              "motion-safe:not-active:duration-400 ease-settle",
              result
                ? "h-52.5 lg:h-[clamp(315px,47vh,600px)]"
                : "h-[clamp(215px,32svh,310px)] sm:h-[clamp(240px,32vh,400px)]",
            )}
            value={text}
            onChange={(e) => {
              edit(e.target.value);
              setPasteHint(false);
            }}
            aria-invalid={invalid}
            aria-describedby="hint counter"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                (e.metaKey || e.ctrlKey) &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Аня подготовит макет, а Борис проверит форму…"
          />
        </div>
        <div className="flex flex-col justify-between gap-1.5 border-t border-line px-4 pt-2 pb-4 sm:flex-row sm:items-center sm:py-4.5 sm:pr-5.5 sm:pl-6.5">
          <div className="flex min-h-10 items-center justify-between gap-3">
            {!text && (
              <Button
                onClick={paste}
                className="sm:after:ml-2 sm:after:h-4 sm:after:w-px sm:after:bg-line"
              >
                <Clipboard />
                Вставить
              </Button>
            )}
            <span
              id="counter"
              className={clsx(
                "text-[13px] tabular-nums whitespace-nowrap",
                over ? "text-error" : "text-muted",
              )}
            >
              {count.format(text.length)} / {count.format(LIMIT)}
            </span>
          </div>
          <SubmitButton pending={pending} busyLabel="Подводим итоги…">
            {error && !invalid
              ? "Повторить"
              : result
                ? "Обновить итоги"
                : "Подвести итоги"}
          </SubmitButton>
        </div>
      </div>
      <Notice
        message={
          over
            ? LONG
            : error ||
              (!text && pasteHint ? "Вставьте текст вручную в поле выше." : "")
        }
      />
      <div className="mt-5 flex min-h-5 items-center justify-between gap-4 px-1 text-[11px] font-[550] text-muted sm:text-xs">
        <span className="mx-auto inline-flex items-center gap-1.5 sm:mx-0">
          <LockKeyhole size={14} />
          Без сохранения истории · Обработка в Cloudflare
        </span>
        {!result && (
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            Ctrl / ⌘ + Enter <CornerDownLeft size={13} />
          </span>
        )}
      </div>
    </form>
  );
}
