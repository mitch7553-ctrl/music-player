import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
export function Sortable({
  items,
  onMove,
  children,
}: {
  items: string[]
  onMove: (from: number, to: number) => void
  children: ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  return (
    <DndContext
      accessibility={{
        announcements: {
          onDragStart: ({ active }) =>
            'Picked up song ' + (items.indexOf(String(active.id)) + 1) + ' of ' + items.length,
          onDragOver: ({ over }) =>
            over
              ? 'Over position ' + (items.indexOf(String(over.id)) + 1) + ' of ' + items.length
              : 'Outside list',
          onDragEnd: ({ over }) =>
            over
              ? 'Dropped at position ' + (items.indexOf(String(over.id)) + 1)
              : 'Order unchanged',
          onDragCancel: () => 'Order unchanged',
        },
      }}
      collisionDetection={closestCenter}
      sensors={sensors}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id)
          onMove(items.indexOf(String(active.id)), items.indexOf(String(over.id)))
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  )
}
export function SortableRow({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  })
  return (
    <div
      ref={setNodeRef}
      className={'sortable' + (isDragging ? ' dragging' : '')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button {...attributes} {...listeners} className="grip icon" aria-label={'Reorder ' + label}>
        <GripVertical size={18} />
      </button>
      {children}
    </div>
  )
}
