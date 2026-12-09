'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'
import { ChoiceSelect } from '@/components/choice-select/ChoiceSelect'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { Button } from '@/design-system/buttons'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import {
  manualOrderTemplateUrl,
  useCreateManualOrdersMutation,
  useDiscardManualOrderImportMutation,
  useGetCurrentManualOrderImportQuery,
  useGetManualOrderChannelsQuery,
  useGetManualOrderImportQuery,
  useRefreshManualOrderImportMutation,
  useStartManualOrderImportMutation,
  useUploadManualOrderMappingMutation,
} from '@/services/api/manualOrders.api'
import { downloadApiFile } from '@/utils/downloadFile'
import { DeleteImportDialog } from './DeleteImportDialog'
import { ImportReview } from './ImportReview'
import { OrdersReadTable, ReadingProgress } from './ImportProgress'
import { CUSTOM_ORDERS_HREF } from './importStatus'
import { ImportSteps } from './ImportSteps'
import type { ManualOrderImport } from './types'

const PDF = ['application/pdf']
const XLSX = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="rounded-lg border border-border bg-surface p-4">
    <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
    <div className="mt-2 space-y-3 text-sm text-text-secondary">{children}</div>
  </section>
)

/** The finished files' result lines (a file that failed says why). */
const Files: React.FC<{ files: ManualOrderImport['files'] }> = ({ files }) => (
  <ul className="space-y-1 text-xs">
    {files.map((file) => (
      <li key={file.name} className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-text-primary">{file.name}</span>
        {file.error ? <span className="text-danger-700">{file.error}</span> : <span className="text-text-muted">{file.parser} · {file.orders} orders</span>}
      </li>
    ))}
  </ul>
)

/** Shipping > Custom Orders > Import: the import is kept on the server and pushed over realtime, so reopening shows the step it was left on. */
export const ManualOrdersScreen: React.FC = () => {
  const router = useRouter()
  const { failure, success } = useApiFeedback()
  const canWrite = useAppAbility().can('write', 'shipping:orders')
  const { data: channels = [] } = useGetManualOrderChannelsQuery()
  const [picked, setPicked] = useState<string | null>(null)
  const channel = picked ?? channels[0]?.channel ?? ''
  const info = channels.find((item) => item.channel === channel)
  // A reopened screen always reads the server first; realtime keeps it current after that
  const { data, isLoading } = useGetCurrentManualOrderImportQuery(channel, { skip: !channel, refetchOnMountOrArgChange: true })
  // The server only offers an unfinished import. One finished while this screen is open stays shown until "New import"
  const open = data?.import ?? null
  const [trackedId, setTrackedId] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState<number | null>(null)
  useEffect(() => {
    if (open) setTrackedId(open.id)
  }, [open])
  const { data: tracked } = useGetManualOrderImportQuery(trackedId ?? 0, { skip: trackedId === null || open !== null })
  const current = open ?? (tracked?.status === 'DONE' && tracked.id !== dismissed ? tracked : null)

  const [start, { isLoading: starting }] = useStartManualOrderImportMutation()
  const [uploadMapping, { isLoading: mapping }] = useUploadManualOrderMappingMutation()
  const [create, { isLoading: creating }] = useCreateManualOrdersMutation()
  const [discard, { isLoading: discarding }] = useDiscardManualOrderImportMutation()
  const [refresh, { isLoading: refreshing }] = useRefreshManualOrderImportMutation()
  const [undoing, setUndoing] = useState(false)
  const [documents, setDocuments] = useState<File[]>([])
  const [sheet, setSheet] = useState<File[]>([])

  const run = async (action: () => Promise<unknown>, fallback: string, done?: string) => {
    try {
      await action()
      if (done) success(done)
    } catch (error) {
      failure(error, fallback)
    }
  }
  const status = current?.status ?? 'NONE'

  return (
    <div className="space-y-4">
      <DeleteImportDialog item={undoing && current ? { id: current.id, status: current.status, created: current.result?.created ?? null } : null} onClose={() => setUndoing(false)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Import orders{current && info ? ` · ${info.label}` : ''}</h1>
        <Button type="button" variant="outline" onClick={() => router.push(CUSTOM_ORDERS_HREF)}>
          Back to Custom Orders
        </Button>
      </div>

      <ImportSteps status={status} skipMapping={info ? !info.needsMappingFile : false} />

      {isLoading || !channel ? (
        <p className="text-sm text-text-muted">Loading…</p>
      ) : !current ? (
        <Panel title="Upload order documents">
          <div className="max-w-xs">
            <ChoiceSelect title="Channel the orders are for" value={channel} onChange={setPicked} options={channels.map((item) => ({ value: item.channel, label: item.label }))} />
          </div>
          <p>PDF packing slips of that channel. Nothing is created yet: the orders are read and shown for review first. A file from another channel is rejected and tells you which channel it looks like.</p>
          <FileDropzone files={documents} onChange={setDocuments} accept={PDF} multiple maxSizeMB={10} title="Drag the PDFs here or browse" disabled={!canWrite} />
          <div className="flex justify-end">
            <Button type="button" disabled={!canWrite || !documents.length} isLoading={starting} onClick={() => run(async () => { await start({ channel, files: documents }).unwrap(); setDocuments([]) }, 'Could not read the documents')}>
              Read orders
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          {(current.status === 'PARSING' || current.status === 'CREATING') && (
            <p role="status" className="rounded-lg border border-info-200 bg-info-50 px-3 py-2 text-sm text-info-700">
              {current.status === 'PARSING' ? 'Reading the documents…' : 'Creating the orders…'} You can leave this page: it keeps going and shows the same step when you return.
            </p>
          )}
          {current.status === 'PARSING' && <ReadingProgress files={current.files} />}

          {current.status === 'FAILED' && (
            <Panel title="The import failed">
              <p role="alert" className="text-danger-700">{current.error}</p>
              <Files files={current.files} />
              <Button type="button" variant="outline" isLoading={discarding} onClick={() => run(() => discard(current.id).unwrap(), 'Could not close the import')}>
                Start over
              </Button>
            </Panel>
          )}

          {(current.status === 'NEEDS_MAPPING' || current.status === 'REVIEW') && (
            <>
              <Panel title="Documents read">
                <ReadingProgress files={current.files} />
                {current.orders.length > 0 && <OrdersReadTable orders={current.orders} />}
              </Panel>

              {current.needsMappingFile && (
                <Panel title="SKU mapping file">
                  <p>The slips carry only a UPC. Download the template, fill in the Platform SKU and Internal SKU of each line, and upload it. Upload a corrected file any time to fix what the review flags.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => run(() => downloadApiFile(manualOrderTemplateUrl(current.id), 'sku-mapping-template.xlsx'), 'Could not download the template')}>
                      Download template (.xlsx)
                    </Button>
                  </div>
                  <FileDropzone files={sheet} onChange={setSheet} accept={XLSX} maxSizeMB={5} title="Drag the filled mapping file here or browse" disabled={!canWrite} />
                  <div className="flex justify-end">
                    <Button type="button" disabled={!canWrite || !sheet.length} isLoading={mapping} onClick={() => run(async () => { await uploadMapping({ id: current.id, file: sheet[0] }).unwrap(); setSheet([]) }, 'Could not apply the mapping file')}>
                      Apply mapping
                    </Button>
                  </div>
                </Panel>
              )}

              {current.error && <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">Last attempt failed: {current.error}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-text-secondary">
                  {current.summary.total} orders · <strong className="text-success-700">{current.summary.ready} ready</strong> · {current.summary.unmapped} with SKUs to map later · {current.summary.blocked} blocked · {current.summary.duplicate} already imported
                </p>
                <div className="flex flex-wrap gap-2">
                  {!current.needsMappingFile && current.summary.unmapped > 0 && (
                    <>
                      <Link href="/dashboard/inventory/sku-mapping" target="_blank" className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm">
                        Open SKU Mapping
                      </Link>
                      <Button type="button" variant="outline" isLoading={refreshing} onClick={() => run(() => refresh(current.id).unwrap(), 'Could not re-check the SKUs')}>
                        Re-check SKUs
                      </Button>
                    </>
                  )}
                  <Button type="button" variant="outline" isLoading={discarding} onClick={() => run(() => discard(current.id).unwrap(), 'Could not discard the import')}>
                    Discard
                  </Button>
                  <Button type="button" disabled={!canWrite || current.summary.ready === 0} isLoading={creating} onClick={() => run(() => create(current.id).unwrap(), 'Could not create the orders')}>
                    Create {current.summary.ready} orders
                  </Button>
                </div>
              </div>
              <ImportReview orders={current.orders} />
            </>
          )}

          {current.status === 'DONE' && current.result && (
            <Panel title="Import complete">
              <p>
                <strong className="text-success-700">{current.result.created} orders created</strong>
                {current.result.skipped > 0 && ` · ${current.result.skipped} left out (blocked or already imported)`}
                {current.result.bound > 0 && ` · ${current.result.bound} SKUs newly mapped`}.
              </p>
              <div className="flex gap-2">
                <Link href="/dashboard/shipping/orders" className="inline-flex h-9 items-center rounded-lg bg-primary-600 px-4 text-sm font-medium text-text-inverse">
                  Open Orders
                </Link>
                <Link href={CUSTOM_ORDERS_HREF} className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm">
                  Back to Custom Orders
                </Link>
                <Button type="button" variant="outline" onClick={() => setDismissed(current.id)}>
                  New import
                </Button>
                {canWrite && (
                  <Button type="button" variant="danger" onClick={() => setUndoing(true)}>
                    Undo import
                  </Button>
                )}
              </div>
              <ImportReview orders={current.orders} />
            </Panel>
          )}
        </>
      )}
    </div>
  )
}
