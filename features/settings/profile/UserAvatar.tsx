'use client'

import React, { useEffect, useState } from 'react'
import { API_BASE_URL } from '@/services/api/baseApi'
import { cn } from '@/utils/cn'

interface UserAvatarProps {
  userId?: string | number | null
  /** Version of the picture (changes with it); none means no picture. */
  version?: number | null
  /** Shown as initials when there is no picture. */
  label: string
  className?: string
}

/** The user's profile picture, or their initial when they have none (or it cannot load). */
export const UserAvatar: React.FC<UserAvatarProps> = ({ userId, version, label, className }) => {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [userId, version])
  const showPicture = userId !== undefined && userId !== null && version != null && !broken
  return (
    <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary-200 font-semibold text-text-secondary', className ?? 'h-9 w-9 text-sm')}>
      {showPicture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${API_BASE_URL}/users/${userId}/avatar?v=${version}`} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        (label[0] ?? 'U').toUpperCase()
      )}
    </div>
  )
}
