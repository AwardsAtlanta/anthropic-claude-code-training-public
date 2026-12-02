import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  exportScopeLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports payments as CSV.
 *
 * Query params:
 * - `columns` (repeated): which columns to include, in order. Required.
 * - `scope`: `current` (default) keeps the active filters; `all` drops them.
 * - the usual payment filters, read by parseFilters.
 *
 * Every row matching the scope is exported, not just one page of the table.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const scope = parseExportScope(params.get("scope"))
  if (!scope) return badRequest("Scope must be current or all.")

  const parsed = parseExportColumns(params.getAll("columns"))
  if (!parsed.ok) return badRequest(parsed.error)

  const requested = parseFilters(params)
  const filters =
    scope === "all"
      ? { ...requested, status: "all" as const, merchantId: undefined, search: undefined, from: undefined, to: undefined }
      : requested

  const rows = sortPayments(filterPayments(filters), filters.sort, filters.direction)

  return new Response(toCsv(rows, parsed.columns), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${exportFilename(new Date(), exportScopeLabel(scope, filters))}"`,
    },
  })
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 })
}
