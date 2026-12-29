import { useEffect, useRef, useState } from "react";
import { useRequest } from "@/hooks/use-request";
import { meeting, transcript, type Meeting } from "@/lib/meeting";
import { highlightQuote } from "@/lib/navigation";
import { INVALID_RESPONSE, SAMPLE } from "@/lib/client";

export function useMeeting(onExpired: () => void) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Meeting | null>(null);
  const [undo, setUndo] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const request = useRequest();
  const dirty = !!text.trim() && text !== SAMPLE;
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
    setText(value);
    setResult(null);
    setUndo("");
    request.setError("");
  }
  function replace(value: string) {
    edit(value);
    if (!value) setUndo(text);
    editor.current?.focus();
  }
  function highlight(quote: string) {
    if (editor.current) void highlightQuote(editor.current, quote);
  }
  function submit() {
    const input = transcript.safeParse(text);
    if (!input.success) {
      request.setError(input.error.issues[0].message);
      editor.current?.focus();
      return;
    }
    return request.run(async () => {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input.data }),
        signal: AbortSignal.timeout(70000),
      });
      if (response.status === 401) {
        onExpired();
        return;
      }
      const data = await response.json().catch(() => null);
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
      setResult(parsed.data);
    });
  }
  return {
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
