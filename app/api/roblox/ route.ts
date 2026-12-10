import { NextResponse } from "next/server";
import { latestRobloxActions } from "../chat/route";

export async function GET() {
  const actionsToSend = [...latestRobloxActions];
  latestRobloxActions.length = 0;
  return NextResponse.json({ actions: actionsToSend });
}
