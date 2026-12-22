import { createContext, useContext } from 'react'
import type { Playlist } from '../types'
export type DialogState =
  | { kind: 'settings' }
  | { kind: 'create' | 'pick'; ids: string[] }
  | { kind: 'delete' | 'rename' | 'tracks'; playlist: Playlist }
export const DialogContext = createContext<(dialog: DialogState) => void>(() => {})
export const useDialog = () => useContext(DialogContext)
