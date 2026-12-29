import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/pt-serif/400.css";
import "@fontsource/pt-serif/400-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Итоги — резюме встречи",
  description: "Из расшифровки встречи в короткое резюме и задачи с цитатами.",
};
export const viewport: Viewport = { themeColor: "#edf4f5" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
