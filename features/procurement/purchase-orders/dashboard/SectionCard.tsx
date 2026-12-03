import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards'
import { Skeleton } from '@/design-system/loaders'
import { cn } from '@/utils/cn'

interface Props {
  title: string
  subtitle?: string
  actions?: React.ReactNode
  className?: string
  /** The section's data; while it is undefined the card shows a skeleton. */
  data: unknown
  children: () => React.ReactNode
}

/** A dashboard card whose body is built only once its section has streamed in. */
export const SectionCard: React.FC<Props> = ({ title, subtitle, actions, className, data, children }) => (
  <Card className={cn('h-full', className)}>
    <CardHeader>
      <div className="flex items-center justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
    </CardHeader>
    <CardContent>
      {data === undefined ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      ) : (
        children()
      )}
    </CardContent>
  </Card>
)
