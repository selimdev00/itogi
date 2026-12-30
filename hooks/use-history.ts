import { useEffect, useState } from "react";
import { HISTORY_KEY, prepend, readHistory, type Entry } from "@/lib/history";
import type { Meeting } from "@/lib/meeting";

export function useHistory(locked: boolean) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    if (locked) return;
    function load(event?: StorageEvent) {
      if (event?.key && event.key !== HISTORY_KEY) return;
      try {
        setEntries(readHistory());
        setWarning("");
      } catch {
        setWarning("Браузер блокирует сохранение истории.");
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [locked]);

  function update(change: (rows: Entry[]) => Entry[]) {
    try {
      const next = change(readHistory());
      if (next.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      else localStorage.removeItem(HISTORY_KEY);
      setEntries(next);
      setWarning("");
    } catch {
      setWarning(
        "Не удалось обновить историю. Проверьте настройки и свободное место в браузере.",
      );
    }
  }

  function save(text: string, result: Meeting) {
    update((rows) =>
      prepend(rows, { id: crypto.randomUUID(), at: Date.now(), text, result }),
    );
  }

  function remove(id?: string) {
    update((rows) => (id ? rows.filter((row) => row.id !== id) : []));
  }

  return { entries, save, remove, warning };
}
