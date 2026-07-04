import { useState } from 'react'

/**
 * Manages an edit modal for a list entity. New items are created in the store
 * immediately (so the modal can bind to a real record), but if the user cancels
 * without saving, the just-created record is removed — no blank "Unnamed" leftovers.
 *
 * `create` should perform the add and return the freshly-created item.
 * `destroy` removes an item by id.
 */
export function useDraftEditor<T extends { id: string }>(config: {
  create: () => T | undefined
  destroy: (id: string) => void
}) {
  const [editing, setEditing] = useState<T | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  return {
    editing,
    /** Add a new record and open it for editing. */
    openNew: () => {
      const fresh = config.create()
      if (fresh) {
        setEditing(fresh)
        setCreatedId(fresh.id)
      }
    },
    /** Open an existing record for editing. */
    openEdit: (item: T) => {
      setEditing(item)
      setCreatedId(null)
    },
    /** Treat an already-created record as a new draft (e.g. a prefilled item). */
    adopt: (item: T) => {
      setEditing(item)
      setCreatedId(item.id)
    },
    /** Dismiss without saving — discards a just-created record. */
    cancel: () => {
      if (createdId) config.destroy(createdId)
      setEditing(null)
      setCreatedId(null)
    },
    /** Close after a successful save — keeps the record. */
    done: () => {
      setEditing(null)
      setCreatedId(null)
    },
  }
}
