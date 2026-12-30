"use client";

import { clsx } from "clsx";
import { useState } from "react";
import { Header } from "@/components/header";
import { History } from "@/components/history";
import { Editor } from "@/components/editor";
import { Results } from "@/components/results";
import { Expand } from "@/components/ui";
import { Unlock } from "@/components/unlock";
import { useMeeting } from "@/hooks/use-meeting";

export default function Notebook({
  locked,
  long,
}: {
  locked: boolean;
  long: string;
}) {
  const [login, setLogin] = useState(locked);
  const model = useMeeting(() => setLogin(true), login, long);
  const { result, highlight } = model;
  const split = !!result && !login;
  return (
    <>
      <Header>{!login && <History model={model} />}</Header>
      <main
        id="main"
        className={clsx(
          "mx-auto mb-15 w-[92%] sm:w-9/10 motion-safe:transition-[max-width,margin]",
          "motion-safe:duration-400 ease-settle",
          split
            ? "mt-11 max-w-[740px] lg:max-w-[1240px]"
            : "mt-10 max-w-[840px] sm:mt-[clamp(50px,9vh,115px)] sm:[@media(max-height:800px)]:mt-10",
        )}
      >
        <div className="@container mb-6.5 text-center sm:mb-8">
          <h1
            className={clsx(
              "mx-auto w-fit text-balance leading-[1.14] font-[720] tracking-[-.035em]",
              "motion-safe:transition-[font-size,translate] motion-safe:duration-400 ease-settle",
              split
                ? "text-3xl sm:text-[39px] lg:translate-x-[calc(50%_-_50cqw)]"
                : "text-[clamp(30px,9vw,40px)] sm:text-[clamp(42px,4vw,56px)]",
            )}
          >
            Итоги встречи
          </h1>
          <Expand open={!split}>
            <p className="mx-auto max-w-[510px] px-1.5 pt-3.5 text-[15px] leading-relaxed text-balance text-muted sm:pt-4 sm:text-[17px]">
              Вставьте расшифровку. В резюме будут решения, задачи и&nbsp;цитаты
              из разговора.
            </p>
          </Expand>
        </div>
        {login ? (
          <Unlock onUnlock={() => setLogin(false)} />
        ) : (
          <div
            className={clsx(
              "grid items-start motion-safe:transition-[grid-template-columns,column-gap]",
              "motion-safe:duration-400 ease-settle",
              split
                ? "gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-[4vw]"
                : "lg:grid-cols-[minmax(0,1fr)_minmax(0,0fr)] lg:gap-x-0",
            )}
          >
            <Editor model={model} />
            {result && (
              <Results
                key={model.revision}
                data={result}
                highlight={highlight}
              />
            )}
          </div>
        )}
      </main>
    </>
  );
}
