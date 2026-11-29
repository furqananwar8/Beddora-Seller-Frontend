import { createSlice, PayloadAction } from '@reduxjs/toolkit'

/**
 * Authentication slice
 * 
 * Manages authentication state (user, account). The session itself is an HttpOnly cookie.
 */

interface User {
  id: string
  email: string
  name: string | null
  isVerified: boolean
  roles: string[]
  /** Changes whenever the profile picture does; null / absent when there is none. It is part of the picture's URL. */
  avatarVersion?: number | null
}

interface AuthState {
  user: User | null
  accountId: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

const initialState: AuthState = {
  user: null,
  accountId: null,
  isAuthenticated: false,
  isLoading: true, // start loading until refresh/auth check completes
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User
        accountId?: string
      }>
    ) => {
      state.user = action.payload.user
      state.accountId = action.payload.accountId || null
      state.isAuthenticated = true
    },
    /** The profile picture changed (the realtime `avatar-done` event): the sidebar shows the new one at once. */
    setAvatarVersion: (state, action: PayloadAction<number | null>) => {
      if (state.user) state.user.avatarVersion = action.payload
    },
    setUserName: (state, action: PayloadAction<string | null>) => {
      if (state.user) state.user.name = action.payload
    },
    setAccountId: (state, action: PayloadAction<string | null>) => {
      state.accountId = action.payload
    },
    clearCredentials: (state) => {
      state.user = null
      state.accountId = null
      state.isAuthenticated = false
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload
    },
    initializeAuth: (state) => {
      // No-op: the session lives in an HttpOnly cookie; the user is loaded from /auth/me
      return state
    },
  },
})

export const {
  setCredentials,
  setAvatarVersion,
  setUserName,
  setAccountId,
  clearCredentials,
  setLoading,
  initializeAuth,
} = authSlice.actions
export default authSlice.reducer
