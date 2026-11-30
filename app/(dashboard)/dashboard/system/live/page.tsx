import { Metadata } from 'next'
import { LiveViewScreen } from '@/features/system/live-view/LiveViewScreen'

export const metadata: Metadata = {
  title: 'Live view | Beddora',
  description: 'Watch what a person is doing in the app, live or from the last few minutes',
}

export default function SystemLiveViewPage() {
  return <LiveViewScreen />
}
