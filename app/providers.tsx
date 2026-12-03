'use client'

import React from 'react'
import { Provider } from 'react-redux'
import { persistor, store } from '@/store/store'
import { ToastContainer } from '@/components/feedback'
import { AuthInitializer } from '@/components/navigation/AuthInitializer'
import { RouteGuard } from '@/components/navigation/RouteGuard'
import { PersistGate } from 'redux-persist/integration/react'
import { AbilityProvider } from '@/casl/AbilityProvider'
import { SyncEventListener } from '@/components/sync/SyncEventListener'
import { BookingEventListener } from '@/features/shipping/BookingEventListener'
import { ContainerUploadEventListener } from '@/features/procurement/containers/uploads/ContainerUploadEventListener'
import { ProfileEventListener } from '@/features/settings/profile/ProfileEventListener'
import { PoImportEventListener } from '@/features/procurement/purchase-orders/import/PoImportEventListener'
import { ProductImportEventListener } from '@/features/procurement/products/import/ProductImportEventListener'
import { RealtimeProvider } from '@/components/realtime/RealtimeProvider'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <AuthInitializer>
          <AbilityProvider>
            <RouteGuard>
              {/* One SSE connection per tab; the inventory sync listener rides it too */}
              <RealtimeProvider>
                <SyncEventListener />
                <BookingEventListener />
                <ProductImportEventListener />
                <PoImportEventListener />
                <ContainerUploadEventListener />
                <ProfileEventListener />
                {children}
              </RealtimeProvider>
              <ToastContainer />
            </RouteGuard>
          </AbilityProvider>
        </AuthInitializer>
      </PersistGate>
    </Provider>
  )
}