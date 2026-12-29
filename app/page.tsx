import Notebook from "./notebook";
import { authorized } from "../lib/access";
import { cookies } from "next/headers";

export default async function Page() {
  return (
    <Notebook locked={!authorized((await cookies()).get("itogi")?.value)} />
  );
}
