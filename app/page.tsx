import Notebook from "@/app/notebook";
import { Header } from "@/components/header";
import { SESSION_COOKIE, authorized } from "@/lib/access";
import { cookies } from "next/headers";

export default async function Page() {
  return (
    <>
      <Header />
      <Notebook
        locked={
          process.env.NEXT_PUBLIC_CLOUD === "true" ||
          !authorized((await cookies()).get(SESSION_COOKIE)?.value)
        }
      />
    </>
  );
}
