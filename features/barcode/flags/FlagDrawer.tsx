'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/design-system/badges'
import { Button } from '@/design-system/buttons'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { fieldClass } from '@/components/form-field/FormField'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { DrawerDetail as Detail, DrawerDetails, DrawerSection as Section, SideDrawer } from '@/features/shipping/shared/SideDrawer'
import { sessionCode } from '@/features/barcode/session/scanSession'
import {
  useCommentOnScanFlagMutation,
  useGetScanFlagQuery,
  useRemoveScanFlagFileMutation,
  useReopenScanFlagMutation,
  useResolveScanFlagMutation,
} from '@/services/api/scanFlags.api'
import { EVENT_LABEL, FLAG_TYPE_BADGE, FLAG_TYPE_LABEL, MAX_FILES, MAX_FILE_MB, fileSize, flagCode, flagWhen } from './flagMeta'
import { FlagFilesModal } from './FlagFilesModal'
import { FlagSessionSection } from './FlagSessionSection'
import { UploadList } from './UploadList'
import { useFlagUploads } from './useFlagUploads'

const EVENTS_PREVIEW = 5

/** One flag in a drawer: what was said, the proof (files can be added any time), everything that happened, and resolving it. */
export const FlagDrawer: React.FC<{ id: number | null; onClose: () => void }> = ({ id, onClose }) => {
  const router = useRouter()
  const ability = useAppAbility()
  const canResolve = ability.can('write', 'barcode:scan-flags.resolve')
  const canFlag = ability.can('write', 'barcode:scan-flags') || ability.can('write', 'barcode:scan-items')
  const { success, failure } = useApiFeedback()
  const { data: flag, isLoading, isError, refetch } = useGetScanFlagQuery(id ?? 0, { skip: id === null })
  const [resolve, { isLoading: resolving }] = useResolveScanFlagMutation()
  const [reopen, { isLoading: reopening }] = useReopenScanFlagMutation()
  const [comment, { isLoading: commenting }] = useCommentOnScanFlagMutation()
  const [removeFile] = useRemoveScanFlagFileMutation()
  const [resolution, setResolution] = useState('')
  const [text, setText] = useState('')
  const [showAllEvents, setShowAllEvents] = useState(false)
  const [picked, setPicked] = useState<File[]>([])
  const [viewingFile, setViewingFile] = useState<string | null>(null)
  const { uploads, upload, retry, dismiss, busy } = useFlagUploads(() => void refetch())

  if (id === null) return null

  const room = flag ? MAX_FILES - flag.files.length - uploads.filter((item) => item.state !== 'failed').length : MAX_FILES
  const addFiles = (next: File[]) => {
    setPicked([])
    if (!flag || next.length === 0) return
    if (next.length > room) return failure(new Error(`A flag can hold ${MAX_FILES} files`), `Only ${Math.max(room, 0)} more file${room === 1 ? '' : 's'} fit on this flag`)
    void upload(flag.id, next)
  }

  const doResolve = () =>
    flag &&
    resolve({ id: flag.id, note: resolution })
      .unwrap()
      .then(() => (setResolution(''), success(`${flagCode(flag.id)} resolved. Reminders stopped.`)))
      .catch((error) => failure(error, 'Could not resolve the flag'))

  return (
    <SideDrawer open title={flag ? flagCode(flag.id) : 'Scan flag'} subtitle={flag ? `${flag.sourceRef}${flag.sessionId ? ` · ${sessionCode(flag.sessionId)}` : ''}` : undefined} onClose={onClose} closeOnEscape={viewingFile === null} widthClass="max-w-xl" state={isLoading ? 'loading' : isError || !flag ? 'error' : 'ready'} errorMessage="Could not load this flag.">
      {flag && (
        <>
          <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
            <Badge variant={FLAG_TYPE_BADGE[flag.type]} size="sm">
              {FLAG_TYPE_LABEL[flag.type]}
            </Badge>
            <Badge variant={flag.status === 'OPEN' ? 'warning' : 'success'} size="sm">
              {flag.status === 'OPEN' ? 'Open' : 'Resolved'}
            </Badge>
            {flag.status === 'OPEN' && flag.reminderCount > 0 && <span className="text-xs text-text-muted">{flag.reminderCount} reminder{flag.reminderCount === 1 ? '' : 's'} sent</span>}
          </div>

          <Section title="Where">
            <DrawerDetails>
              <Detail label="Record">{flag.sourceRef}</Detail>
              <Detail label="SKU">{flag.sku ? <span className="font-mono text-xs">{flag.sku}</span> : '-'}</Detail>
              <Detail label="Scanned code">{flag.code ? <span className="font-mono text-xs">{flag.code}</span> : '-'}</Detail>
              <Detail label="Flagged by">
                {flag.flaggedBy.name ?? '-'} · {flagWhen(flag.createdAt)}
              </Detail>
              {flag.sessionId && (
                <Detail label="Session">
                  <button type="button" className="font-semibold text-primary-600 hover:underline" onClick={() => router.push(`/dashboard/barcode/session/${flag.sessionId}`)}>
                    {sessionCode(flag.sessionId)}
                  </button>
                </Detail>
              )}
            </DrawerDetails>
          </Section>

          <Section title="Notes">
            <p className="whitespace-pre-line rounded-lg border border-border bg-secondary-50 p-3 text-sm text-text-primary">{flag.note}</p>
          </Section>

          <Section title={`Attachments (${flag.files.length})`}>
            <ul className="space-y-1.5">
              {flag.files.length === 0 && uploads.length === 0 && <li className="text-sm text-text-muted">No files yet.</li>}
              {flag.files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                  <button type="button" onClick={() => setViewingFile(file.id)} title="Preview" className="min-w-0 truncate text-left font-semibold text-text-primary hover:text-primary-600 hover:underline">
                    {file.originalName}
                  </button>
                  <span className="flex flex-none items-center gap-3 text-xs text-text-muted">
                    {fileSize(file.sizeBytes)}
                    <button type="button" className="hover:text-danger-600" aria-label={`Remove ${file.originalName}`} onClick={() => void removeFile({ id: flag.id, fileId: file.id }).unwrap().catch((error) => failure(error, 'Could not remove the file'))}>
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2">
              <UploadList uploads={uploads} onRetry={retry} onDismiss={dismiss} />
            </div>
            {canFlag && room > 0 && (
              <div className="mt-3">
                <FileDropzone multiple files={picked} onChange={addFiles} title="Add files: drag here or browse" hint={`Up to ${MAX_FILES} files in all, ${MAX_FILE_MB} MB each. You can add files any time, also after it is resolved.`} maxSizeMB={MAX_FILE_MB} disabled={busy && uploads.length >= MAX_FILES} />
              </div>
            )}
          </Section>

          {flag.sessionId && <FlagSessionSection sessionId={flag.sessionId} />}

          <Section title="Activity">
            <ol className={`space-y-2 border-l-2 border-border pl-4 text-sm ${showAllEvents ? 'max-h-72 overflow-y-auto pr-2' : ''}`}>
              {(showAllEvents ? flag.events : flag.events.slice(0, EVENTS_PREVIEW)).map((event) => (
                <li key={event.id} className="relative">
                  <span className={`absolute -left-[1.4rem] top-1.5 h-2 w-2 rounded-full ${event.kind === 'REMINDER' ? 'bg-warning-600' : event.kind === 'RESOLVED' ? 'bg-success-600' : 'bg-text-primary'}`} />
                  <b>{EVENT_LABEL[event.kind]}</b>
                  {event.actor?.name ? ` · ${event.actor.name}` : ''}
                  {event.text && event.kind !== 'REMINDER' ? <span className="text-text-secondary">: {event.text}</span> : null}
                  <span className="ml-2 text-xs text-text-muted">{flagWhen(event.createdAt)}</span>
                </li>
              ))}
            </ol>
            {flag.events.length > EVENTS_PREVIEW && (
              <button type="button" className="mt-2 text-xs font-medium text-primary-600 hover:underline" onClick={() => setShowAllEvents((v) => !v)}>
                {showAllEvents ? 'Show less' : `View more (${flag.events.length - EVENTS_PREVIEW})`}
              </button>
            )}
            {canResolve && (
              <div className="mt-3 flex gap-2">
                <input value={text} onChange={(event) => setText(event.target.value)} maxLength={1000} placeholder="Add a comment…" aria-label="Add a comment" className={fieldClass()} />
                <Button size="sm" variant="outline" disabled={!text.trim() || commenting} onClick={() => void comment({ id: flag.id, text }).unwrap().then(() => setText('')).catch((error) => failure(error, 'Could not add the comment'))}>
                  Comment
                </Button>
              </div>
            )}
          </Section>

          {canResolve && (
            <Section title={flag.status === 'OPEN' ? 'Resolve' : 'Resolved'}>
              {flag.status === 'OPEN' ? (
                <>
                  <textarea value={resolution} onChange={(event) => setResolution(event.target.value)} rows={3} maxLength={1000} placeholder="What was done? (required) e.g. UPC added to the product" aria-label="What was done" className={fieldClass()} />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-text-muted">Reminders stop the moment this is saved.</span>
                    <Button size="sm" disabled={!resolution.trim() || resolving} onClick={() => void doResolve()}>
                      {resolving ? 'Saving…' : '✓ Mark resolved'}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-text-secondary">
                    {flag.resolvedBy?.name ?? 'Someone'}: {flag.resolutionNote}
                  </span>
                  <Button size="sm" variant="outline" disabled={reopening} onClick={() => void reopen(flag.id).unwrap().then(() => success(`${flagCode(flag.id)} reopened`)).catch((error) => failure(error, 'Could not reopen the flag'))}>
                    Reopen
                  </Button>
                </div>
              )}
            </Section>
          )}
        </>
      )}
      <FlagFilesModal flagId={viewingFile === null ? null : flag?.id ?? null} initialFileId={viewingFile ?? undefined} onClose={() => setViewingFile(null)} />
    </SideDrawer>
  )
}
