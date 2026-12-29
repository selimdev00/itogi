import { useRef, useState } from "react";
import { NETWORK_ERROR } from "@/lib/client";

export function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError("");
    try {
      await action();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      running.current = false;
      setPending(false);
    }
  }
  return { pending, error, setError, run };
}
