import Notebook from "@/app/notebook";
import { readFileSync } from "node:fs";
import { SESSION_COOKIE, authorized } from "@/lib/access";
import { cookies } from "next/headers";

const long = readFileSync("docs/meeting.txt", "utf8").trim();

export default async function Page() {
  return (
    <Notebook
      long={long}
      locked={
        process.env.NEXT_PUBLIC_CLOUD === "true" ||
        !authorized((await cookies()).get(SESSION_COOKIE)?.value)
      }
    />
  );
}
