"use client";
import { useEffectEvent, useEffect } from "react";
import { SubmitButton, Notice } from "@/components/ui";
import { useRequest } from "@/hooks/use-request";

export function Unlock({ onUnlock }: { onUnlock: () => void }) {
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
  useEffect(() => {
    const key = new URLSearchParams(location.hash.slice(1)).get("key");
    if (key) {
      history.replaceState(null, "", location.pathname);
      void autoUnlock(key);
    }
  }, []);
  return (
    <form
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
        required
      />
      <Notice message={error} />
      <SubmitButton pending={pending} busyLabel="Проверяем…">
        Открыть
      </SubmitButton>
    </form>
  );
}
