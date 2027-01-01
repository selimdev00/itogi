import { useEffect, useRef, useState } from "react";
import { useRequest } from "@/hooks/use-request";
import { meeting, transcript, type Meeting } from "@/lib/meeting";
import { highlightQuote } from "@/lib/navigation";
import { INVALID_RESPONSE, examples } from "@/lib/client";
import { useHistory } from "@/hooks/use-history";
import type { Entry } from "@/lib/history";

export function useMeeting(
  onExpired: () => void,
  locked: boolean,
  long: string,
) {
  const history = useHistory(locked);
  const samples = examples(long);
  const [revision, setRevision] = useState(0);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Meeting | null>(null);
  const [undo, setUndo] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const request = useRequest();
  const dirty =
    !!text.trim() &&
    !samples.some((s) => s.text === text) &&
    !history.entries.some((e) => e.text === text);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(value: string) {
    if (request.pending) return;
    setText(value);
    setResult(null);
    setUndo(value ? "" : text);
    request.setError("");
  }
  function replace(value: string) {
    if (request.pending) return;
    edit(value);
    if (editor.current) editor.current.scrollTop = 0;
    editor.current?.focus();
  }
  function restore(entry: Entry) {
    if (request.pending) return;
    edit(entry.text);
    if (editor.current) editor.current.scrollTop = 0;
    setRevision((n) => n + 1);
    setResult(entry.result);
  }
  function stop() {
    request.cancel();
    editor.current?.focus();
  }
  function highlight(quote: string, start?: number) {
    if (editor.current) void highlightQuote(editor.current, quote, start);
  }
  function submit() {
    if (request.pending) return;
    const input = transcript.safeParse(text);
    if (!input.success) {
      request.setError(input.error.issues[0].message);
      editor.current?.focus();
      return;
    }
    return request.run(async (signal) => {
      const timeout = AbortSignal.timeout(70000);
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input.data }),
        signal: AbortSignal.any([signal, timeout]),
      });
      signal.throwIfAborted();
      timeout.throwIfAborted();
      if (response.status === 401) {
        onExpired();
        return;
      }
      const data = await response.json().catch(() => null);
      signal.throwIfAborted();
      timeout.throwIfAborted();
      if (!response.ok) {
        request.setError(
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : INVALID_RESPONSE,
        );
        return;
      }
      const parsed = meeting.safeParse(data);
      if (!parsed.success) {
        request.setError(INVALID_RESPONSE);
        return;
      }
      setRevision((n) => n + 1);
      setResult(parsed.data);
      history.save(text, parsed.data);
    });
  }
  return {
    samples,
    history,
    dirty,
    revision,
    restore,
    stop,
    text,
    result,
    editor,
    undo,
    edit,
    replace,
    highlight,
    submit,
    error: request.error,
    pending: request.pending,
  };
}
