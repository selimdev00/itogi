import { useEffect, useRef, useState } from "react";
import { NETWORK_ERROR } from "@/lib/client";

export function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setPending(false);
  }

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError("");
    try {
      await action(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      setError(
        error instanceof DOMException && error.name === "TimeoutError"
          ? "Сервер не ответил вовремя. Попробуйте ещё раз."
          : NETWORK_ERROR,
      );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(false);
      }
    }
  }
  return { pending, error, setError, run, cancel };
}
