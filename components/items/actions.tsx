'use client'

import { createContext, useContext } from 'react'
import { addItem, deleteItem, moveContents, moveItem, updateItem } from '@/app/actions/items'

/**
 * The item writes the panel makes. In the app these are the server actions.
 * The public demo swaps in versions that change local state, so the demo runs
 * the same panel code as the app instead of a copy of it.
 */
export type ItemActions = {
  addItem: typeof addItem
  deleteItem: typeof deleteItem
  moveContents: typeof moveContents
  moveItem: typeof moveItem
  updateItem: typeof updateItem
}

const ItemActionsContext = createContext<ItemActions>({
  addItem, deleteItem, moveContents, moveItem, updateItem,
})

export const ItemActionsProvider = ItemActionsContext.Provider

export function useItemActions(): ItemActions {
  return useContext(ItemActionsContext)
}
