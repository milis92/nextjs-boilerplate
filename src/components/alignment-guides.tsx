"use client"

import { useRef, useState } from "react"
import { Columns3, FlipVertical2, Grid3x3, Rows3, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type Axis = "horizontal" | "vertical"

type Guide = {
  id: number
  axis: Axis
  position: number
}

type GridKind = "columns" | "baseline" | "squares"

const gridToggles: { kind: GridKind; label: string; Icon: typeof Columns3 }[] =
  [
    { kind: "columns", label: "Toggle 12-column grid", Icon: Columns3 },
    { kind: "baseline", label: "Toggle 8px baseline grid", Icon: Rows3 },
    { kind: "squares", label: "Toggle 8px square grid", Icon: Grid3x3 },
  ]

/**
 * Development-only alignment guides: spawn horizontal/vertical lines that span
 * the full viewport, drag them to check element alignment, double-click a line
 * to remove it. Common design grids (12-column, 8px baseline, 8px squares) can
 * be toggled as non-interactive overlays. Never rendered in production (see the
 * layout's NODE_ENV gate), so the strings are intentionally not translated.
 */
export function AlignmentGuides() {
  const [guides, setGuides] = useState<Guide[]>([])
  const [grids, setGrids] = useState<GridKind[]>([])
  const nextId = useRef(0)

  function toggleGrid(kind: GridKind) {
    setGrids((current) =>
      current.includes(kind)
        ? current.filter((grid) => grid !== kind)
        : [...current, kind]
    )
  }

  function addGuide(axis: Axis) {
    const center =
      axis === "horizontal" ? window.innerHeight / 2 : window.innerWidth / 2
    setGuides((current) => [
      ...current,
      { id: nextId.current++, axis, position: Math.round(center) },
    ])
  }

  function moveGuide(id: number, position: number) {
    setGuides((current) =>
      current.map((guide) => (guide.id === id ? { ...guide, position } : guide))
    )
  }

  function removeGuide(id: number) {
    setGuides((current) => current.filter((guide) => guide.id !== id))
  }

  return (
    <>
      {grids.map((kind) => (
        <GridOverlay key={kind} kind={kind} />
      ))}
      {guides.map((guide) => (
        <GuideLine
          key={guide.id}
          guide={guide}
          onMove={moveGuide}
          onRemove={removeGuide}
        />
      ))}
      <div className="fixed right-4 bottom-4 z-[9999] flex gap-1 rounded-md border bg-background/90 p-1 shadow-sm backdrop-blur">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Add horizontal guide"
          title="Add horizontal guide"
          onClick={() => addGuide("horizontal")}
        >
          <FlipVertical2 aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Add vertical guide"
          title="Add vertical guide"
          onClick={() => addGuide("vertical")}
        >
          <FlipVertical2 className="rotate-90" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Remove all guides"
          title="Remove all guides"
          disabled={guides.length === 0}
          onClick={() => setGuides([])}
        >
          <Trash2 aria-hidden="true" />
        </Button>
        <div aria-hidden="true" className="my-1 w-px bg-border" />
        {gridToggles.map(({ kind, label, Icon }) => (
          <Button
            key={kind}
            type="button"
            variant={grids.includes(kind) ? "secondary" : "ghost"}
            size="icon"
            aria-pressed={grids.includes(kind)}
            aria-label={label}
            title={label}
            onClick={() => toggleGrid(kind)}
          >
            <Icon aria-hidden="true" />
          </Button>
        ))}
      </div>
    </>
  )
}

function GridOverlay({ kind }: { kind: GridKind }) {
  if (kind === "columns") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[9998] grid grid-cols-12 gap-6 px-6"
      >
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="bg-fuchsia-500/10" />
        ))}
      </div>
    )
  }

  // Literal cyan-500: Tailwind 4 tree-shakes unused --color-* variables, so
  // var(--color-cyan-500) is not reliably available here.
  const line = "rgb(6 182 212 / 0.35)"
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9998]"
      style={{
        backgroundImage:
          kind === "baseline"
            ? `repeating-linear-gradient(to bottom, ${line} 0 1px, transparent 1px 8px)`
            : `repeating-linear-gradient(to bottom, ${line} 0 1px, transparent 1px 8px),
               repeating-linear-gradient(to right, ${line} 0 1px, transparent 1px 8px)`,
      }}
    />
  )
}

function GuideLine({
  guide,
  onMove,
  onRemove,
}: {
  guide: Guide
  onMove: (id: number, position: number) => void
  onRemove: (id: number) => void
}) {
  const isHorizontal = guide.axis === "horizontal"

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return
    }
    const max = isHorizontal ? window.innerHeight : window.innerWidth
    const raw = isHorizontal ? event.clientY : event.clientX
    onMove(guide.id, Math.round(Math.min(Math.max(raw, 0), max)))
  }

  return (
    // 9px-wide hit area centered on the 1px line so it stays grabbable.
    <div
      aria-hidden="true"
      className={`fixed z-[9999] ${
        isHorizontal
          ? "inset-x-0 h-[9px] cursor-row-resize"
          : "inset-y-0 w-[9px] cursor-col-resize"
      }`}
      style={
        isHorizontal
          ? { top: guide.position - 4 }
          : { left: guide.position - 4 }
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onDoubleClick={() => onRemove(guide.id)}
    >
      <div
        className={`absolute bg-fuchsia-500 ${
          isHorizontal
            ? "inset-x-0 top-[4px] h-px"
            : "inset-y-0 left-[4px] w-px"
        }`}
      />
      <span
        className={`absolute rounded bg-fuchsia-500 px-1 font-mono text-[10px] leading-4 text-white ${
          isHorizontal ? "top-[7px] left-1" : "top-1 left-[7px]"
        }`}
      >
        {guide.position}px
      </span>
    </div>
  )
}
