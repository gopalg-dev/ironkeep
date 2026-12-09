import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'

import type { LibraryRow } from '@/lib/library'

/** The list the exercise drawer steps through with Previous and Next. A page publishes its own while it is open. */
const ListContext = createContext<{
  among: LibraryRow[] | null
  setAmong: (list: LibraryRow[] | null) => void
}>({ among: null, setAmong: () => {} })

/** Around the app's stack, so a page and the drawer raised over it share the list (the web's `ExerciseListProvider`). */
export function ExerciseListProvider({ children }: { children: ReactNode }) {
  const [among, setAmong] = useState<LibraryRow[] | null>(null)
  return <ListContext.Provider value={{ among, setAmong }}>{children}</ListContext.Provider>
}

/**
 * For a page that lists lifts: the drawer then has Previous and Next through `list`, the rows in view, until the
 * page leaves. A lift opened anywhere else, by its picture, is one lift, with nothing to step through.
 */
export function useExerciseList(list: LibraryRow[]) {
  const { setAmong } = useContext(ListContext)
  useEffect(() => {
    setAmong(list)
    return () => setAmong(null)
  }, [list, setAmong])
}

/** The list a page published, or null when the drawer was opened on one lift. */
export function useExerciseAmong(): LibraryRow[] | null {
  return useContext(ListContext).among
}
