import { History as HistoryIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useChoices, type Model } from "@/components/choices";
import { HISTORY_LIMIT } from "@/lib/history";

const date = new Intl.DateTimeFormat("ru", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function History({ model }: { model: Model }) {
  const { entries, remove, warning } = model.history;
  const { choose, dialog, setConfirm, show } = useChoices(model);
  return (
    <>
      <Button aria-haspopup="dialog" disabled={model.pending} onClick={show}>
        <HistoryIcon />
        История
      </Button>
      {dialog(
        "История встреч",
        <>
          <p className="text-muted">
            {entries.length ? "Здесь хранятся" : "Здесь появятся"} тексты и
            итоги последних {HISTORY_LIMIT} встреч. Они доступны только в этом
            браузере.
          </p>
          {warning && (
            <p role="alert" className="text-error">
              {warning}
            </p>
          )}
          {entries.length > 0 && (
            <>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                {entries.map((entry) => {
                  const { at, id, result } = entry;
                  const when = date.format(at);
                  return (
                    <li key={id} className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => choose(() => model.restore(entry))}
                        className="min-w-0 flex-1 py-4 text-left hover:text-accent"
                      >
                        <span className="line-clamp-2 text-[15px] leading-snug font-semibold wrap-anywhere">
                          {result.summary}
                        </span>
                        <span className="mt-1.5 block text-[13px] text-muted tabular-nums">
                          {when} · Задач: {result.tasks.length}
                          {result.questions?.length
                            ? " · Уточнить: " + result.questions.length
                            : ""}
                        </span>
                      </button>
                      <Button
                        variant="icon"
                        aria-label={`Удалить встречу от ${when}`}
                        onClick={() =>
                          setConfirm({
                            question:
                              "Удалить текст и итоги этой встречи из истории?",
                            label: "Удалить",
                            action: () => remove(id),
                          })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  );
                })}
              </ol>
              <Button
                className="mt-3"
                onClick={() =>
                  setConfirm({
                    question: "Удалить все встречи из истории этого браузера?",
                    label: "Удалить все",
                    action: () => remove(),
                  })
                }
              >
                Очистить историю
              </Button>
            </>
          )}
        </>,
      )}
    </>
  );
}
