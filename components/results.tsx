import { useId, useState, useEffect, useRef } from "react";
import { CalendarDays, ChevronDown, UserRound } from "lucide-react";
import {
  type Meeting,
  type Task,
  meetingText,
  taskText,
  NO_TASKS,
} from "@/lib/meeting";
import { afterLayout, scrollBehavior } from "@/lib/navigation";
import { Button, Expand, Heading } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";

type Highlight = (quote: string) => void;
type TaskProps = {
  task: Task;
  open: boolean;
  onToggle: () => void;
  highlight: Highlight;
};

function TaskRow({ task, open, onToggle, highlight }: TaskProps) {
  const id = useId();
  return (
    <li className="border-t border-line py-3 last:border-b">
      <div className="flex items-start">
        <button
          type="button"
          className="group min-w-0 flex-1 py-2 pr-1 text-left text-[17px] font-[730] hover:text-accent motion-safe:transition-colors"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
        >
          <span>{task.description}</span>
          <span className="mt-2.5 flex flex-wrap gap-x-4.5 gap-y-2 text-sm font-[550] text-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_svg]:size-4">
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
            <span className="text-accent">
              Цитата
              <ChevronDown className="motion-safe:duration-250 ease-settle group-aria-expanded:rotate-180 motion-safe:transition-transform" />
            </span>
          </span>
        </button>
        <CopyButton text={taskText(task)} />
      </div>
      <Expand id={id} open={open}>
        <blockquote className="my-2 rounded-md bg-quote px-4 py-2.5 font-serif leading-relaxed whitespace-pre-wrap italic">
          {task.evidence}
        </blockquote>
        <Button
          variant="link"
          className="mx-1.5 mb-1.5"
          onClick={() => highlight(task.evidence)}
        >
          Выделить в тексте
        </Button>
      </Expand>
    </li>
  );
}

export function Results({
  data,
  highlight,
}: {
  data: Meeting;
  highlight: Highlight;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    section.focus({ preventScroll: true });
    const stacked = window.matchMedia("(width < 64rem)");
    if (!stacked.matches) return;
    let cancelled = false;
    void afterLayout(section).then((focused) => {
      if (!cancelled && focused && stacked.matches) {
        section.scrollIntoView({ block: "start", behavior: scrollBehavior() });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <section
      aria-label="Итоги встречи"
      className="min-w-0 scroll-mt-6 pt-2.5 wrap-anywhere outline-none motion-safe:animate-reveal lg:motion-safe:[animation-delay:150ms]"
      tabIndex={-1}
      ref={ref}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>Резюме встречи</Heading>
        <CopyButton text={meetingText(data)} label="Скопировать всё" />
      </div>
      <p className="mt-4 mb-8 font-serif text-[17px] leading-relaxed sm:text-[19px]">
        {data.summary}
      </p>
      <Heading>
        Задачи{" "}
        <span className="ml-1 align-middle font-sans text-base font-semibold text-accent">
          {data.tasks.length}
        </span>
      </Heading>
      {data.tasks.length ? (
        <ul className="mt-4">
          {data.tasks.map((task, i) => (
            <TaskRow
              key={task.evidence + i}
              task={task}
              open={opened === i}
              onToggle={() => setOpened(opened === i ? null : i)}
              highlight={highlight}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-4">{NO_TASKS}</p>
      )}
    </section>
  );
}
