'use client'

import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { baseApi } from '@/services/api/baseApi'
import { setAvatarVersion } from '@/store/auth.slice'
import { useAppDispatch } from '@/store/hooks'
import { addNotification } from '@/store/ui.slice'
import { applyAvatarEvent, type AvatarEvent } from './avatarUploadStore'

/**
 * Follows the user's profile picture upload wherever they are in the app: the Profile tab reads the progress from the store,
 * and the end of it is toasted here, so leaving the screen mid-upload still tells them. A finished upload changes the picture in
 * the sidebar right away. Must be rendered inside `RealtimeProvider`.
 */
export const ProfileEventListener: React.FC = () => {
  const dispatch = useAppDispatch()
  useRealtime('user.profile', (message) => {
    const { done, failed } = applyAvatarEvent({ type: message.type, data: message.data } as unknown as AvatarEvent)
    if (done) {
      dispatch(setAvatarVersion(done.version))
      dispatch(baseApi.util.invalidateTags(['Auth']))
      dispatch(addNotification({ type: 'success', message: 'Your profile picture was updated' }))
    }
    if (failed) dispatch(addNotification({ type: 'error', message: `Your profile picture could not be uploaded: ${failed.error}` }))
  })
  return null
}
