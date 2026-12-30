import { login } from "@/lib/access";

export function POST(req: Request) {
  return login(
    req,
    process.env.ITOGI_ACCESS_KEY,
    process.env.NODE_ENV === "production",
  );
}
