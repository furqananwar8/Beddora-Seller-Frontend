import { Metadata } from 'next'
import { PageHeader } from '@/components/layout'
import { ThreePlStatsScreen } from '@/features/settings/threepl-stats/ThreePlStatsScreen'

export const metadata: Metadata = {
  title: 'Thrive 3PL stats | Beddora',
  description: 'Every Thrive 3PL API call, live, with the monthly quota and the job schedules',
}

/** Thrive 3PL stats: the 500-calls-a-month quota, each job's schedule, and every API call as it happens. */
export default function ThreePlStatsPage() {
  return (
    <div className="space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title="Thrive 3PL stats" description="Every call to the 3PL API, the monthly quota and the job schedules" />
      <ThreePlStatsScreen />
    </div>
  )
}
