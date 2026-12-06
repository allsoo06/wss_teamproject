import { NextResponse } from "next/server";
import { getUser, isDevMode } from "@/lib/session";
import { handle } from "@/lib/http";

export const GET = handle(async () => {
  const user = await getUser();
  return NextResponse.json({ user, devMode: isDevMode() });
});
