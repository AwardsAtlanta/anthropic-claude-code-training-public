"use client"

import { Button } from "@/components/Button"
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/Drawer"
import { Download } from "lucide-react"
import { useState } from "react"

const COLUMN_LABELS: Record<string, string> = {
  id: "Payment ID",
  created_at: "Date (UTC)",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

type Scope = "current" | "all"

/**
 * Export options for the payments table. Submits a plain GET form to
 * /api/payments/export, which validates every value again on the server.
 */
export function ExportDialog({
  columns,
  defaultColumns,
  filterParams,
  currentCount,
  allCount,
}: {
  columns: readonly string[]
  defaultColumns: readonly string[]
  /** The active filters, passed through for the "current filter" scope. */
  filterParams: [string, string][]
  currentCount: number
  allCount: number
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([...defaultColumns])
  const [scope, setScope] = useState<Scope>("current")

  const toggle = (column: string, checked: boolean) =>
    setSelected((prev) =>
      // Keep the table's column order, whatever order boxes are ticked in.
      columns.filter((c) => (c === column ? checked : prev.includes(c))),
    )

  const rowCount = scope === "all" ? allCount : currentCount
  const canDownload = selected.length > 0 && rowCount > 0

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setSelected([...defaultColumns])
          setScope("current")
        }
      }}
    >
      <DrawerTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <form
          method="get"
          action="/api/payments/export"
          className="flex flex-1 flex-col"
          onSubmit={(event) => {
            if (!canDownload) {
              event.preventDefault()
              return
            }
            setOpen(false)
          }}
        >
          <DrawerHeader>
            <DrawerTitle>Export payments</DrawerTitle>
            <DrawerDescription>
              Choose what goes in the CSV before you download it.
            </DrawerDescription>
          </DrawerHeader>

          <DrawerBody className="space-y-6">
            <fieldset>
              <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
                Scope
              </legend>
              <div className="mt-2 space-y-2">
                {(
                  [
                    ["current", "Current filter", currentCount],
                    ["all", "All payments", allCount],
                  ] as const
                ).map(([value, label, count]) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-gray-200 px-3 py-2 text-sm has-[:checked]:border-blue-500 dark:border-gray-800"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="scope"
                        value={value}
                        checked={scope === value}
                        onChange={() => setScope(value)}
                        className="size-4 accent-blue-500"
                      />
                      <span className="text-gray-900 dark:text-gray-50">{label}</span>
                    </span>
                    <span className="tabular-nums text-gray-500">
                      {count.toLocaleString()} {count === 1 ? "row" : "rows"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
                Columns
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {columns.map((column) => (
                  <label
                    key={column}
                    className="flex cursor-pointer items-center gap-2 text-sm text-gray-900 dark:text-gray-50"
                  >
                    <input
                      type="checkbox"
                      name="columns"
                      value={column}
                      checked={selected.includes(column)}
                      onChange={(event) => toggle(column, event.target.checked)}
                      className="size-4 accent-blue-500"
                    />
                    {COLUMN_LABELS[column] ?? column}
                  </label>
                ))}
              </div>
              {selected.length === 0 && (
                <p className="mt-3 text-sm text-red-600 dark:text-red-500" role="status">
                  Choose at least one column to export.
                </p>
              )}
              {selected.includes("last4") && (
                <p className="mt-3 text-sm text-amber-700 dark:text-amber-500" role="status">
                  Card last four is included. Remove it before sending this file to a merchant.
                </p>
              )}
            </fieldset>

            {scope === "current" &&
              filterParams.map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value} />
              ))}
          </DrawerBody>

          <DrawerFooter className="mt-auto gap-2">
            <DrawerClose asChild>
              <Button type="button" variant="secondary">
                Cancel
              </Button>
            </DrawerClose>
            <Button type="submit" disabled={!canDownload}>
              Download {rowCount.toLocaleString()} {rowCount === 1 ? "row" : "rows"}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  )
}
