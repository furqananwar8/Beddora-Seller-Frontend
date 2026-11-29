'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Button } from '@/design-system/buttons'
import { Input } from '@/design-system/inputs'
import { formatBytes } from '@/features/finance/shared/format'
import { useUpdateCurrentUserMutation } from '@/services/api/users.api'
import { setUserName } from '@/store/auth.slice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addNotification } from '@/store/ui.slice'
import { AVATAR_MAX_BYTES, avatarFileProblem, uploadAvatar, useAvatarUpload } from './avatarUploadStore'
import { UserAvatar } from './UserAvatar'

/** Settings › General › Profile Info: the user's name and profile picture (an image up to 5 MB, its progress followed live). */
export const ProfileInfoTab: React.FC = () => {
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)
  const upload = useAvatarUpload()
  const fileInput = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(user?.name ?? '')
  const [problem, setProblem] = useState<string | null>(null)
  const [updateUser, { isLoading: saving }] = useUpdateCurrentUserMutation()

  useEffect(() => setName(user?.name ?? ''), [user?.name])

  const busy = upload.status === 'sending' || upload.status === 'saving'
  const trimmed = name.trim()
  const changed = trimmed !== (user?.name ?? '') && trimmed.length > 0

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!changed) return
    try {
      await updateUser({ name: trimmed }).unwrap()
      dispatch(setUserName(trimmed))
      dispatch(addNotification({ type: 'success', message: 'Your name was updated' }))
    } catch (error: any) {
      dispatch(addNotification({ type: 'error', message: error?.data?.error ?? 'Could not update your name' }))
    }
  }

  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const issue = avatarFileProblem(file)
    setProblem(issue)
    if (!issue) void uploadAvatar(file)
  }

  return (
    <div className="space-y-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 md:p-8">
      <section>
        <h2 className="mb-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">Profile picture</h2>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">An image (JPG, PNG, WEBP or GIF) up to {formatBytes(AVATAR_MAX_BYTES)}. Documents and other files are not accepted.</p>
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar userId={user?.id} version={user?.avatarVersion} label={user?.name || user?.email || 'U'} className="h-20 w-20 text-2xl" />
          <div className="min-w-[16rem] flex-1 space-y-2">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={pick} />
            <Button type="button" variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}>
              {busy ? 'Uploading…' : user?.avatarVersion ? 'Change picture' : 'Upload picture'}
            </Button>
            {problem && <p className="text-sm text-danger-600">{problem}</p>}
            {(upload.status === 'sending' || upload.status === 'saving') && (
              <div role="progressbar" aria-valuenow={upload.percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-2 overflow-hidden rounded-full bg-secondary-100">
                  <div className="h-full rounded-full bg-primary-600 transition-all" style={{ width: `${upload.percent}%` }} />
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  {upload.status === 'saving' ? 'Saving…' : `${formatBytes(upload.loaded)} of ${formatBytes(upload.total)} · ${upload.percent}%`} · {upload.name}
                </p>
                <p className="text-xs text-text-muted">You can leave this screen: we will tell you when it is done.</p>
              </div>
            )}
            {upload.status === 'failed' && <p className="text-sm text-danger-600">{upload.error}</p>}
            {upload.status === 'done' && <p className="text-sm text-success-700">Picture updated.</p>}
          </div>
        </div>
      </section>

      <form onSubmit={saveName} className="max-w-md space-y-3">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Name</h2>
        <Input label="Full name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
        <Input label="Email" value={user?.email ?? ''} disabled readOnly />
        <Button type="submit" disabled={!changed || saving}>
          {saving ? 'Saving…' : 'Save name'}
        </Button>
      </form>
    </div>
  )
}
