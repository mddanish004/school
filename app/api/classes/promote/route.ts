import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      source?: string;
      target?: string;
      studentIds?: unknown;
    };
    const source = String(body.source || "");
    const target = String(body.target || "");
    if (!source || !target) {
      return NextResponse.json({ status: "error", message: "Select source and target." }, { status: 400 });
    }
    const hasSelection = Array.isArray(body.studentIds);
    const studentIds = hasSelection
      ? (body.studentIds as unknown[]).filter(
          (id): id is string => typeof id === "string" && id.length > 0
        )
      : [];
    if (hasSelection && studentIds.length === 0) {
      return NextResponse.json({ status: "error", message: "Select at least one student to promote." }, { status: 400 });
    }
    const [srcClass, srcSec] = source.split("|");
    if (target === "GRADUATE") {
      if (srcClass !== "12") {
        return NextResponse.json({ status: "error", message: "Only Class 12 can be marked Graduated." }, { status: 400 });
      }
      const rows = hasSelection
        ? await sql`
            UPDATE students SET status = 'Graduated', updated_at = now()
            WHERE class_name = ${srcClass} AND section = ${srcSec}
              AND LOWER(status) NOT IN ('left', 'graduated', 'failed', 'fail')
              AND id = ANY(${studentIds})
            RETURNING id
          `
        : await sql`
            UPDATE students SET status = 'Graduated', updated_at = now()
            WHERE class_name = ${srcClass} AND section = ${srcSec}
              AND LOWER(status) NOT IN ('left', 'graduated', 'failed', 'fail')
            RETURNING id
          `;
      return NextResponse.json({ status: "success", count: rows.length });
    }
    const [tgtClass, tgtSec] = target.split("|");
    const rows = hasSelection
      ? await sql`
          UPDATE students SET class_name = ${tgtClass}, section = ${tgtSec}, updated_at = now()
          WHERE class_name = ${srcClass} AND section = ${srcSec}
            AND LOWER(status) NOT IN ('left', 'graduated', 'failed', 'fail')
            AND id = ANY(${studentIds})
          RETURNING id
        `
      : await sql`
          UPDATE students SET class_name = ${tgtClass}, section = ${tgtSec}, updated_at = now()
          WHERE class_name = ${srcClass} AND section = ${srcSec}
            AND LOWER(status) NOT IN ('left', 'graduated', 'failed', 'fail')
          RETURNING id
        `;
    return NextResponse.json({ status: "success", count: rows.length });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Promotion failed." }, { status: 500 });
  }
}
