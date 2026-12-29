import { useState, useEffect } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  UserRound,
} from "lucide-react";
import { type Meeting, meetingText, taskText, NO_TASKS } from "../lib/meeting";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (status) {
      const id = setTimeout(() => setStatus(""), 2500);
      return () => clearTimeout(id);
    }
  }, [status]);
  return (
    <button
      type="button"
      className={label ? "quiet" : "icon"}
      aria-label={status || label || "Скопировать задачу"}
      title={label || "Скопировать задачу"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("Скопировано");
        } catch {
          setStatus("Скопируйте вручную");
        }
      }}
    >
      {status === "Скопировано" ? <Check /> : <Copy />}
      <span role="status" className={label ? "" : "feedback"}>
        {status || label}
      </span>
    </button>
  );
}

export default function Results({
  data,
  highlight,
}: {
  data: Meeting;
  highlight: (quote: string) => void;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2>Резюме встречи</h2>
        <CopyButton text={meetingText(data)} label="Скопировать всё" />
      </div>
      <p className="summary">{data.summary}</p>
      <h2>
        Задачи <span>{data.tasks.length}</span>
      </h2>
      {!data.tasks.length ? (
        <p className="empty">{NO_TASKS}</p>
      ) : (
        <ul>
          {data.tasks.map((task, i) => (
            <li key={i}>
              <div className="flex items-start">
                <button
                  type="button"
                  className="task"
                  aria-expanded={opened === i}
                  aria-controls={"quote-" + i}
                  onClick={() => setOpened(opened === i ? null : i)}
                >
                  <span>{task.description}</span>
                  <span className="meta">
                    {task.assignee && (
                      <span>
                        <UserRound />
                        {task.assignee}
                      </span>
                    )}
                    {task.deadline && (
                      <span>
                        <CalendarDays />
                        {task.deadline}
                      </span>
                    )}
                    <span className="source">
                      Цитата
                      <ChevronDown />
                    </span>
                  </span>
                </button>
                <CopyButton text={taskText(task)} label="" />
              </div>
              <div id={"quote-" + i} hidden={opened !== i}>
                <blockquote>{task.evidence}</blockquote>
                <button
                  className="sample"
                  onClick={() => highlight(task.evidence)}
                >
                  Выделить в тексте
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
