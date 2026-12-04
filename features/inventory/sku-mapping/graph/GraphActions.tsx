'use client'

import { createContext, useContext } from 'react'
import type { ChannelSku } from '@/services/api/skuMapping.api'

/** What the graph's nodes and edges can ask the screen to do (kept out of node data so layout stays pure). */
export interface GraphActions {
  select: (key: string) => void
  /** Links an internal SKU to a channel SKU: the line drawn from the channel SKU's handle to it. */
  connect: (rowKey: string, productId: number) => void
  setQuantity: (row: ChannelSku, productId: number, quantity: number) => void
  /** The X on an internal SKU: unbinds it from the selected channel SKU, else removes it from the graph. */
  dismissInternal: (productId: number) => void
  /** The X on a channel SKU: removes it from the graph (its binding is kept). */
  dismissChannel: (rowKey: string) => void
  /** Channel SKUs ticked for a bulk remove. */
  checked: ReadonlySet<string>
  toggleChecked: (key: string) => void
  readOnly: boolean
}

const GraphActionsContext = createContext<GraphActions | null>(null)

export const GraphActionsProvider = GraphActionsContext.Provider

export function useGraphActions(): GraphActions {
  const actions = useContext(GraphActionsContext)
  if (!actions) throw new Error('useGraphActions must be used inside <GraphActionsProvider>')
  return actions
}
