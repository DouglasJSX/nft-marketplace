import type { KeyboardEvent } from 'react'

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

// WAI-ARIA tabs/radiogroup: arrows, Home and End move focus and selection among the enabled items (roving tabindex).
export function rovingKeys(e: KeyboardEvent<HTMLElement>) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=tab],[role=radio]:not(:disabled)')]
  const i = items.indexOf(document.activeElement as HTMLElement)
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key in STEP ? (i + STEP[e.key]! + items.length) % items.length : -1
  if (i < 0 || next < 0) return
  e.preventDefault()
  items[next]!.focus()
  items[next]!.click()
}
