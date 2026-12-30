"use client";
import { useEffectEvent, useEffect, useState } from "react";
import { SubmitButton, Notice } from "@/components/ui";
import { useRequest } from "@/hooks/use-request";

export function Unlock({ onUnlock }: { onUnlock: () => void }) {
  const [ready, setReady] = useState(false);
  const { pending, error, setError, run } = useRequest();
  function unlock(key: string) {
    return run(async () => {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
      });
      if (response.ok) onUnlock();
      else setError("Ключ не подошёл. Проверьте его и повторите попытку.");
    });
  }
  const autoUnlock = useEffectEvent(unlock);
  const restoreSession = useEffectEvent(() =>
    run(async () => {
      const response = await fetch("/api/access", { cache: "no-store" });
      if (response.status === 204) onUnlock();
    }),
  );
  useEffect(() => {
    setReady(true);
    const key = new URLSearchParams(location.hash.slice(1)).get("key");
    if (key) {
      history.replaceState(null, "", location.pathname);
      void autoUnlock(key);
    } else if (process.env.NEXT_PUBLIC_CLOUD === "true") {
      // The static page cannot read an HttpOnly cookie at build time.
      void restoreSession();
    }
  }, []);
  return (
    <form
      method="post"
      className="mx-auto grid w-full max-w-[480px] gap-4 rounded-2xl bg-white p-7 shadow-paper motion-safe:animate-enter"
      onSubmit={(e) => {
        e.preventDefault();
        void unlock(String(new FormData(e.currentTarget).get("key")).trim());
      }}
    >
      <label className="font-bold" htmlFor="key">
        Ключ доступа к демонстрации
      </label>
      <input
        className="min-w-0 rounded-lg border border-muted p-3"
        id="key"
        name="key"
        type="password"
        autoComplete="off"
        disabled={!ready || pending}
        required
      />
      <Notice message={error} />
      <noscript>Для входа включите JavaScript в браузере.</noscript>
      <SubmitButton pending={!ready || pending} busyLabel="Проверяем…">
        Открыть
      </SubmitButton>
    </form>
  );
}
