import Image from "next/image";
import { Help } from "@/components/help";

export function Header({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        className="absolute top-4 left-4 z-10 rounded-lg bg-white p-3 not-focus:sr-only"
        href="#main"
      >
        К содержанию
      </a>
      <header className="mx-auto flex h-17.5 w-9/10 max-w-7xl items-center justify-between border-b border-line sm:h-22 sm:[@media(max-height:800px)]:h-18.5">
        <div className="flex items-center gap-2 text-[22px] font-extrabold tracking-[-.04em] sm:gap-2.5 sm:text-[26px]">
          <Image
            src="/icon.svg"
            width={35}
            height={35}
            alt=""
            className="size-7.5 sm:size-8.75"
            unoptimized
          />
          Итоги
        </div>
        <div className="flex items-center gap-3 sm:gap-6">
          {children}
          <Help />
        </div>
      </header>
    </>
  );
}
