'use client'

import React from 'react'
import { Card, CardContent } from '@/design-system/cards'
import { Spinner } from '@/design-system/loaders'
import { cn } from '@/utils/cn'

export interface KpiCardProps {
  title: string
  value: React.ReactNode
  subtitle?: string
  icon?: React.ReactNode
  iconClassName?: string
  className?: string
  /** The figure is not ready: the card keeps its title and centres a spinner in place of the figure and subtitle. */
  loading?: boolean
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconClassName,
  className,
  loading,
}) => {
  return (
    <Card className={cn('h-full', className)}>
      <CardContent>
        <div className="flex items-start justify-between">
          <div className={cn(loading && 'w-full')}>
            <p className="text-sm text-text-muted">{title}</p>
            {loading ? (
              <div className="flex h-14 items-center justify-center" role="status" aria-label={`${title} is loading`}>
                <Spinner />
              </div>
            ) : (
              <>
                <div className="mt-2 text-metric">{value}</div>
                {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
              </>
            )}
          </div>
          {icon && <div className={cn('text-primary-600', iconClassName)}>{icon}</div>}
        </div>
      </CardContent>
    </Card>
  )
}

