"use client";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  Clipboard,
  CornerDownLeft,
  FileText,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  X,
} from "lucide-react";
import { EMPTY, LIMIT, LONG, meeting, type Meeting } from "../lib/meeting";
import Results from "./results";

const SAMPLE = `Ира: Давайте сверимся перед запуском. Первую версию выпускаем в пятницу, как и планировали.

Аня: Я подготовлю макет главной страницы.

Борис: А я проверю форму регистрации до четверга.

Ира: Хорошо. Перевод на английский пока отложим. На этой неделе выпускаем только русскую версию.`;
const count = new Intl.NumberFormat("ru");
const networkError =
  "Нет связи с сервером. Проверьте подключение и повторите запрос.";

function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="quiet" onClick={() => ref.current?.showModal()}>
        <CircleHelp size={17} />
        Как это работает
      </button>
      <dialog ref={ref} aria-labelledby="help-title">
        <div className="flex items-center justify-between gap-4">
          <h2 id="help-title">Как это работает</h2>
          <button
            className="icon"
            aria-label="Закрыть"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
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
          Для обработки текст передаётся в OpenAI через OpenCode. Приложение не
          ведёт историю встреч. Не вставляйте конфиденциальные данные.
        </p>
      </dialog>
    </>
  );
}
function Unlock({ onUnlock }: { onUnlock: () => void }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function unlock(key: string) {
    setPending(true);
    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
      });
      if (response.ok) onUnlock();
      else setError("Ключ не подошёл. Проверьте его и повторите попытку.");
    } catch {
      setError(networkError);
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    const key = new URLSearchParams(location.hash.slice(1)).get("key");
    if (key) {
      history.replaceState(null, "", location.pathname);
      void unlock(key);
    }
  }, []);
  return (
    <form
      className="access"
      onSubmit={(e) => {
        e.preventDefault();
        void unlock(String(new FormData(e.currentTarget).get("key")).trim());
      }}
    >
      <label htmlFor="key">Ключ доступа к демонстрации</label>
      <input id="key" name="key" type="password" autoComplete="off" required />
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={pending}>
        {pending ? "Проверяем…" : "Открыть"}
        <ArrowRight />
      </button>
    </form>
  );
}

export default function Notebook({ locked }: { locked: boolean }) {
  const [login, setLogin] = useState(locked);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Meeting | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [manualPaste, setManualPaste] = useState(false);
  const [undo, setUndo] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const dirty = !!text.trim() && text !== SAMPLE;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (result) output.current?.focus();
  }, [result]);
  function edit(value: string) {
    setText(value);
    setResult(null);
    setError("");
    setManualPaste(false);
    setUndo("");
  }
  const invalid = text.length > LIMIT || error === EMPTY;
  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
      if (!value) throw new Error();
      if (!editor.current?.value) edit(value);
    } catch {
      setManualPaste(true);
    }
    editor.current?.focus();
  }
  async function run() {
    if (pending) return;
    if (!text.trim() || text.length > LIMIT) {
      setError(text.length > LIMIT ? LONG : EMPTY);
      editor.current?.focus();
      return;
    }
    setError("");
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(70000),
      });
      if (response.status === 401) {
        setLogin(true);
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || networkError);
        return;
      }
      setResult(meeting.parse(data));
    } catch {
      setError(networkError);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <a className="skip" href="#main">
        К содержанию
      </a>
      <header className="flex items-center justify-between">
        <div className="brand">
          <svg aria-hidden="true" width="35" height="35" viewBox="0 0 40 40">
            <rect width="40" height="40" rx="11" fill="currentColor" />
            <path
              d="M9 10h22M9 17h14M9 24h7m3 1 4 4 9-11"
              stroke="white"
              fill="none"
              strokeWidth="3.3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
          Итоги
        </div>
        <Help />
      </header>
      <main id="main" className={result ? "complete" : ""}>
        <div className="intro">
          <h1>Итоги встречи</h1>
          {!result && (
            <p>
              Вставьте расшифровку. В резюме будут решения, задачи и&nbsp;цитаты
              из разговора.
            </p>
          )}
        </div>
        {login ? (
          <Unlock onUnlock={() => setLogin(false)} />
        ) : (
          <div className="workspace">
            <form
              ref={form}
              onSubmit={(e) => {
                e.preventDefault();
                void run();
              }}
              className="editor"
            >
              <div className="toolbar flex items-center justify-between">
                <label htmlFor="transcript">
                  <FileText size={17} />
                  Текст встречи
                </label>
                {text ? (
                  <button
                    type="button"
                    className="quiet"
                    disabled={pending}
                    onClick={() => {
                      edit("");
                      setUndo(text);
                      editor.current?.focus();
                    }}
                  >
                    <X size={15} />
                    Очистить
                  </button>
                ) : undo ? (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => edit(undo)}
                  >
                    <RotateCcw size={15} />
                    Вернуть текст
                  </button>
                ) : (
                  <button
                    type="button"
                    className="sample"
                    onClick={() => {
                      edit(SAMPLE);
                      editor.current?.focus();
                    }}
                  >
                    <BookOpen size={16} />
                    Вставить пример
                  </button>
                )}
              </div>
              <div className="paper">
                <textarea
                  id="transcript"
                  name="transcript"
                  ref={editor}
                  spellCheck={false}
                  autoComplete="off"
                  readOnly={pending}
                  value={text}
                  onChange={(e) => edit(e.target.value)}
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
                      form.current?.requestSubmit();
                    }
                  }}
                  placeholder="Аня подготовит макет, а Борис проверит форму…"
                />
              </div>
              <div className="controls flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {!text && (
                    <button
                      type="button"
                      className="quiet paste"
                      onClick={paste}
                    >
                      <Clipboard size={16} />
                      Вставить
                    </button>
                  )}
                  <span
                    id="counter"
                    className={text.length > LIMIT ? "over" : ""}
                  >
                    {count.format(text.length)} / {count.format(LIMIT)}
                  </span>
                </div>
                <button
                  className="primary"
                  aria-live="polite"
                  disabled={pending}
                  type="submit"
                >
                  {pending ? (
                    <>
                      <LoaderCircle className="spin" />
                      Подводим итоги…
                    </>
                  ) : error && !invalid ? (
                    <>
                      <RotateCcw />
                      Повторить
                    </>
                  ) : (
                    <>
                      {result ? "Обновить итоги" : "Подвести итоги"}
                      <ArrowRight />
                    </>
                  )}
                </button>
              </div>
              <div id="hint" role="status">
                {text.length > LIMIT
                  ? LONG
                  : error ||
                    (manualPaste ? "Вставьте текст вручную в поле выше." : "")}
              </div>
              <div className="foot flex items-center justify-between gap-4">
                <span>
                  <LockKeyhole size={14} />
                  Без сохранения истории · Обработка в OpenAI
                </span>
                <span className="shortcut">
                  Ctrl / ⌘ + Enter <CornerDownLeft size={13} />
                </span>
              </div>
            </form>
            {result && (
              <section
                aria-label="Итоги встречи"
                className="results"
                tabIndex={-1}
                ref={output}
              >
                <Results
                  data={result}
                  highlight={(quote) => {
                    const target = editor.current;
                    if (!target) return;
                    const start = text.indexOf(quote);
                    if (start < 0) return;
                    target.focus();
                    target.setSelectionRange(start, start + quote.length);
                  }}
                />
              </section>
            )}
          </div>
        )}
      </main>
    </>
  );
}
