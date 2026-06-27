import { NextResponse } from "next/server";
import { listReviews } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ reviews: listReviews() });
}
