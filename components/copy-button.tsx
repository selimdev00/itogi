import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  const message =
    status === "copied"
      ? "Скопировано"
      : status === "failed"
        ? "Скопируйте вручную"
        : "";
  const title = label || "Скопировать задачу";
  return (
    <Button
      variant={label ? "quiet" : "icon"}
      aria-label={message || title}
      title={title}
      onClick={copy}
    >
      {status === "copied" ? (
        <Check className="text-accent motion-safe:animate-check" />
      ) : (
        <Copy />
      )}
      <span
        role="status"
        className={
          label
            ? ""
            : "absolute top-full right-0 z-10 rounded-md bg-ink p-2 whitespace-nowrap text-white empty:hidden motion-safe:not-empty:animate-enter"
        }
      >
        {message || label}
      </span>
    </Button>
  );
}
