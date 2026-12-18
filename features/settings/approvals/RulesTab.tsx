'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import {
  useGetApprovalActionsQuery,
  useGetApprovalRuleQuery,
  useGetApprovalUsersQuery,
  useGetDepartmentsQuery,
  useSaveApprovalRuleMutation,
  type ApprovalRule,
  type AssigneePlatform,
  type AssigneeVariant,
  type Completion,
  type Department,
  type PersonRef,
  type RuleAssignee,
} from '@/services/api/approvals.api'
import { UnsavedChangesDialog } from '@/components/unsaved-changes-dialog/UnsavedChangesDialog'
import type { Slots } from './ApprovalsScreen'
import { AddPicker, Btn, Chip, FooterBar, Loading, PaneTitle, RemoveBtn, Select, SideItem, SideTitle, Tag, TwoPane, type PickOption } from './ui'
import { cn } from '@/utils/cn'
import { otherKeys, routeOf, scopeBadge, SHIPMENT, stagesOf } from './scopes'

// Same order as the design
const GROUP_ORDER = ['Procurement', 'Finance']
const ACTION_ORDER = ['procurement.po.submit', 'procurement.purchase-invoice.submit', 'procurement.price-analysis.approve', 'finance.payment-request.submit']
const rank = (list: string[], item: string) => (list.indexOf(item) + 1 || 99)

const COMPLETIONS: Array<{ value: Completion; label: string }> = [
  { value: 'ANY', label: 'Any one approves' },
  { value: 'ALL', label: 'Everyone approves' },
  { value: 'PER_GROUP', label: 'One from each team' },
]

const platformTag = z.enum(['ECOMMERCE', 'RETAIL']).nullish()
const variantTag = z.string().nullish()

const assigneeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('USER'), userId: z.number(), platform: platformTag, variant: variantTag }),
  z.object({ kind: z.literal('DEPARTMENT'), departmentId: z.number(), platform: platformTag, variant: variantTag }),
  z.object({ kind: z.literal('PLATFORM') }),
])

const schema = z.object({
  isActive: z.boolean(),
  lateRejecterIds: z.array(z.number()),
  steps: z.array(z.object({ uid: z.string(), completion: z.enum(['ANY', 'ALL', 'PER_GROUP']), appliesTo: z.array(z.string()), assignees: z.array(assigneeSchema).min(1, 'Add at least one person to every step') })).max(10),
})

type Values = z.infer<typeof schema>

const nameOf = (person: PersonRef) => person.name ?? person.email
const platformOf = (assignee: RuleAssignee): AssigneePlatform | null => (assignee.kind === 'PLATFORM' ? null : (assignee.platform ?? null))
const variantOf = (assignee: RuleAssignee): AssigneeVariant | null => (assignee.kind === 'PLATFORM' ? null : (assignee.variant ?? null))
/** How a step can ask different people: per brand, or per shipment type (the channel of the request's shipments). */
type SplitBy = 'platform' | 'variant'
const tagOf = (assignee: RuleAssignee, by: SplitBy) => (by === 'platform' ? platformOf(assignee) : variantOf(assignee))
/** The same person (or department) under the same list: someone may be in the Ecommerce list and the Retail list at once. */
const same = (a: RuleAssignee, b: RuleAssignee) => a.kind === b.kind && platformOf(a) === platformOf(b) && variantOf(a) === variantOf(b) && (a.kind === 'USER' ? a.userId === (b as typeof a).userId : a.kind === 'DEPARTMENT' ? a.departmentId === (b as typeof a).departmentId : true)
const PLATFORM_NAME: Record<AssigneePlatform, string> = { ECOMMERCE: 'Ecommerce', RETAIL: 'Retail' }

const valuesOf = (rule: ApprovalRule): Values => ({
  isActive: rule.isActive,
  lateRejecterIds: rule.lateRejecters.map((person) => person.id),
  steps: rule.steps.map((step, index) => ({
    uid: `s${index}`,
    completion: step.completion,
    appliesTo: step.appliesTo,
    assignees: step.assignees.map((a): RuleAssignee => (a.kind === 'USER' ? { kind: 'USER', userId: a.userId, platform: a.platform ?? null, variant: a.variant ?? null } : a.kind === 'DEPARTMENT' ? { kind: 'DEPARTMENT', departmentId: a.departmentId, platform: a.platform ?? null, variant: a.variant ?? null } : { kind: 'PLATFORM' })),
  })),
})

interface Lookups {
  users: PersonRef[]
  departments: Department[]
}

const headsOf = (department: Department) => department.members.filter((member) => member.isHead).map(nameOf)

/** What a chip shows today: the person, or the department with the heads it goes to right now. */
function chipText(assignee: RuleAssignee, { users, departments }: Lookups): React.ReactNode {
  if (assignee.kind === 'USER') return nameOf(users.find((user) => user.id === assignee.userId) ?? { id: 0, name: 'Unknown person', email: '' })
  if (assignee.kind === 'DEPARTMENT') {
    const department = departments.find((candidate) => candidate.id === assignee.departmentId)
    if (!department) return 'Unknown department'
    const heads = headsOf(department)
    return (
      <>
        {department.name} heads · <b>{heads.length ? heads.join(', ') : 'none set'}</b>
      </>
    )
  }
  return 'By product platform'
}

/** A toggle for one kind of record a step applies to. */
const ScopeToggle: React.FC<{ label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; small?: boolean }> = ({ label, on, onChange, disabled, small }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={on}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className={cn('ds-circle border px-3 py-1 text-[13px] transition-colors disabled:opacity-50', small && 'px-2.5 text-xs', on ? 'border-slate-800 bg-slate-800 font-semibold text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}
  >
    {on ? '✓ ' : ''}
    {label}
  </button>
)

/** Per shipment type people only make sense for a step that serves shipments alone. */
const canSplitByType = (appliesTo: string[]) => appliesTo.length === 1 && appliesTo[0] === SHIPMENT

/** What the open editor tells the tab, so moving to another rule can ask about unsaved changes first. */
interface EditorGuard {
  dirty: boolean
  /** Saves the form; false when it is invalid or the save failed. */
  save: () => Promise<boolean>
}

interface EditorProps {
  guard: React.MutableRefObject<EditorGuard | null>
  rule: ApprovalRule
  lookups: Lookups
  readOnly: boolean
  slots: Slots
}

const RuleEditor: React.FC<EditorProps> = ({ guard, rule, lookups, readOnly, slots }) => {
  const { success, failure } = useApiFeedback()
  const [save, { isLoading: saving }] = useSaveApprovalRuleMutation()
  const { control, handleSubmit, watch, setValue, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: valuesOf(rule) })
  const { fields, append, insert, remove } = useFieldArray({ control, name: 'steps' })
  const steps = watch('steps')
  const dragFrom = useRef<number | null>(null)
  const stages = stagesOf(steps ?? [])
  const stageOf = (index: number) => stages.findIndex((stage) => stage.includes(index))
  /** Dragging a stage moves all of its rules; it can land anywhere: first, middle or last. */
  const moveStage = (from: number, to: number) => {
    const order = [...stages]
    order.splice(to, 0, ...order.splice(from, 1))
    setValue('steps', order.flat().map((at) => steps[at]), { shouldDirty: true })
  }
  const newStep = (appliesTo: string[]) => ({ uid: `n${Date.now()}${Math.random()}`, completion: 'ANY' as const, appliesTo, assignees: [] })
  const lateIds = watch('lateRejecterIds')
  const setLateIds = (next: number[]) => setValue('lateRejecterIds', next, { shouldDirty: true })
  const dirty = formState.isDirty
  // Steps that ask different people per brand or per shipment type (opened by that option, or because the rule already does)
  const [split, setSplit] = useState<Record<string, SplitBy | null>>({})
  const splitOf = (index: number): SplitBy | null => split[steps[index].uid] ?? (steps[index].assignees.some((assignee) => platformOf(assignee) !== null) ? 'platform' : steps[index].assignees.some((assignee) => variantOf(assignee) !== null) ? 'variant' : null)
  const hasScopes = rule.scopes.length > 0
  const others = otherKeys(rule)
  const toggleScope = (index: number, keys: string[], on: boolean) => {
    const current = steps[index].appliesTo
    const next = on ? [...new Set([...current, ...keys])] : current.filter((key) => !keys.includes(key))
    if (next.length === 0 && !on) return // nothing picked would mean all payments: that has its own toggle
    setValue(`steps.${index}.appliesTo`, next, { shouldDirty: true })
    // Per shipment type people only make sense while the step serves shipments alone
    if (splitOf(index) === 'variant' && !(next.length === 1 && next[0] === SHIPMENT)) {
      setAssignees(index, steps[index].assignees.filter((assignee) => variantOf(assignee) === null))
      setSplit((all) => ({ ...all, [steps[index].uid]: null }))
    }
  }

  const setAssignees = (index: number, next: RuleAssignee[]) => setValue(`steps.${index}.assignees`, next, { shouldDirty: true, shouldValidate: formState.isSubmitted })
  const addMany = (index: number, added: RuleAssignee[]) => setAssignees(index, [...steps[index].assignees, ...added.filter((assignee) => !steps[index].assignees.some((existing) => same(existing, assignee)))])

  let saved = false
  const submit = handleSubmit(async (values) => {
    try {
      const body = { isActive: true, lateRejecterIds: values.lateRejecterIds, steps: values.steps.map(({ completion, appliesTo, assignees }) => ({ completion, appliesTo, assignees })) }
      const result = await save({ key: rule.key, body }).unwrap()
      reset(valuesOf(result))
      success(`${rule.label}: rule saved`)
      saved = true
    } catch (error) {
      failure(error, 'Could not save the rule')
    }
  })

  guard.current = { dirty, save: async () => { saved = false; await submit(); return saved } }
  useEffect(() => () => { guard.current = null }, [guard])

  /** Everything that can still join a step: people and departments (their heads). `tag` = the brand / shipment type list the picker belongs to (none: the single list). */
  const pickOptions = (index: number, tag: Partial<Record<SplitBy, string>> = {}): Array<PickOption & { assignee: RuleAssignee }> => {
    const current = steps[index].assignees
    const taken = (candidate: RuleAssignee) => current.some((existing) => same(existing, candidate))
    const scope = { platform: (tag.platform ?? null) as AssigneePlatform | null, variant: tag.variant ?? null }
    return [
      ...lookups.departments
        .filter((department) => !taken({ kind: 'DEPARTMENT', departmentId: department.id, ...scope }))
        .map((department) => ({ key: `d${department.id}`, label: `${department.name} heads`, hint: headsOf(department).join(', ') || 'no head', assignee: { kind: 'DEPARTMENT', departmentId: department.id, ...scope } as RuleAssignee })),
      ...lookups.users.filter((user) => !taken({ kind: 'USER', userId: user.id, ...scope })).map((user) => ({ key: `u${user.id}`, label: nameOf(user), hint: 'Person', assignee: { kind: 'USER', userId: user.id, ...scope } as RuleAssignee })),
    ]
  }

  /** The lists a split step shows: one per brand, or one per shipment type. */
  const listsOf = (by: SplitBy) =>
    by === 'platform'
      ? (['ECOMMERCE', 'RETAIL'] as const).map((value) => ({ value: value as string, label: `${PLATFORM_NAME[value]} brand asks` }))
      : rule.variants.map((variant) => ({ value: variant.key, label: hasScopes ? `${variant.label} shipment asks` : `${variant.label} approvers` }))

  const addPicked = (index: number, picked: Array<PickOption & { assignee: RuleAssignee }>) => addMany(index, picked.map((option) => option.assignee))

  return (
    <form onSubmit={submit} noValidate>
      <FooterBar slot={slots.footer} status={dirty ? 'Unsaved changes' : 'All changes saved'}>
        <Btn disabled={!dirty || saving} onClick={() => reset(valuesOf(rule))}>
          Discard
        </Btn>
        <Btn primary disabled={!dirty || saving || readOnly} onClick={() => void submit()}>
          {saving ? 'Saving…' : 'Save rule'}
        </Btn>
      </FooterBar>

      <PaneTitle title={rule.label}>
        Runs when the <b>{rule.buttonLabel}</b> button on {rule.where} is used.
      </PaneTitle>

      {fields.map((_, index) => {
        const step = steps[index]
        if (!step) return null
        const error = formState.errors.steps?.[index]?.assignees?.message
        const stageNo = stageOf(index)
        const inStage = stages[stageNo]
        const first = inStage[0] === index
        const lastInStage = inStage[inStage.length - 1] === index
        const siblings = inStage.filter((at) => at !== index).map((at) => steps[at])
        const covered = new Set(inStage.flatMap((at) => steps[at].appliesTo))
        const allPayments = step.appliesTo.length === 0
        const taken = (key: string) => siblings.some((sibling) => sibling.appliesTo.includes(key))
        const addable = [!covered.has(SHIPMENT) && [SHIPMENT], others.every((key) => !covered.has(key)) && others].filter(Boolean) as string[][]
        return (
          // A key of our own: the form library renews its row ids when a step's people change, which remounted the whole card
          <div key={step.uid} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragFrom.current !== null && dragFrom.current !== stageNo) moveStage(dragFrom.current, stageNo); dragFrom.current = null }}>
            <div className="relative rounded-lg border border-slate-200 bg-white p-4">
              {/* The last step stays: a rule always has someone to approve or reject */}
              {!readOnly && steps.length > 1 && <RemoveBtn corner label="Remove rule" onClick={() => remove(index)} />}
              <div className="flex items-center gap-3 pr-10">
                {first ? (
                  <span draggable={!readOnly} onDragStart={() => { dragFrom.current = stageNo }} title="Drag to move the stage" className={cn('select-none text-slate-400', !readOnly && 'cursor-grab')}>
                    ⋮⋮
                  </span>
                ) : (
                  <span className="w-[1ch]" />
                )}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center ds-circle bg-blue-600 text-[13px] font-bold leading-none text-white">{stageNo + 1}</span>
                <span className="text-[13px] text-slate-600">Move on when</span>
                <Controller
                  control={control}
                  name={`steps.${index}.completion`}
                  render={({ field: completion }) => (
                    <Select<Completion | 'BRAND' | 'TYPE'>
                      options={[
                        ...COMPLETIONS,
                        ...(rule.supportsPlatform ? [{ value: 'BRAND' as const, label: 'Different people per brand' }] : []),
                        ...((hasScopes ? canSplitByType(step.appliesTo) : rule.variants.length > 0) ? [{ value: 'TYPE' as const, label: hasScopes ? 'Different people per shipment type' : 'Different people per channel' }] : []),
                      ]}
                      value={splitOf(index) === 'platform' ? 'BRAND' : splitOf(index) === 'variant' ? 'TYPE' : completion.value}
                      onChange={(next) => {
                        if (next === 'BRAND' || next === 'TYPE') {
                          const by: SplitBy = next === 'BRAND' ? 'platform' : 'variant'
                          // Only the tagged lists ask anyone now: people from the single list are dropped
                          setAssignees(index, step.assignees.filter((assignee) => tagOf(assignee, by) !== null))
                          completion.onChange('ANY') // one approver from the list is enough
                          return setSplit((current) => ({ ...current, [step.uid]: by }))
                        }
                        // Back to one list for every record: the brand / shipment type lists are dropped
                        const was = splitOf(index)
                        if (was) {
                          setAssignees(index, step.assignees.filter((assignee) => tagOf(assignee, was) === null))
                          setSplit((current) => ({ ...current, [step.uid]: null }))
                        }
                        completion.onChange(next)
                      }}
                      searchable={false}
                      disabled={readOnly || saving}
                      width="w-64"
                    />
                  )}
                />
                {hasScopes && <Tag tone={step.appliesTo.includes(SHIPMENT) ? 'indigo' : 'slate'}>{scopeBadge(rule, step.appliesTo)}</Tag>}
              </div>
              {hasScopes && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]" data-testid={`applies-to-${index}`}>
                  <span className="text-slate-600">Applies to</span>
                  <ScopeToggle label="All payments" on={allPayments} disabled={readOnly || saving || siblings.length > 0} onChange={(on) => setValue(`steps.${index}.appliesTo`, on ? [] : others, { shouldDirty: true })} />
                  <span className="text-slate-300">|</span>
                  <ScopeToggle label="Shipment" on={step.appliesTo.includes(SHIPMENT)} disabled={readOnly || saving || allPayments || taken(SHIPMENT)} onChange={(on) => toggleScope(index, [SHIPMENT], on)} />
                  <ScopeToggle label="Other payments" on={others.every((key) => step.appliesTo.includes(key))} disabled={readOnly || saving || allPayments || others.some(taken)} onChange={(on) => toggleScope(index, others, on)} />
                  {!allPayments && <span className="text-slate-300">|</span>}
                  {!allPayments && others.map((key) => (
                    <ScopeToggle key={key} small label={rule.scopes.find((scope) => scope.key === key)?.label ?? key} on={step.appliesTo.includes(key)} disabled={readOnly || saving || taken(key)} onChange={(on) => toggleScope(index, [key], on)} />
                  ))}
                </div>
              )}
              {!splitOf(index) && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {!readOnly && <AddPicker label="+ Add person or department head" options={pickOptions(index)} onAdd={(picked) => addPicked(index, picked)} empty="Everyone is already in this step." width="w-80" />}
                  {step.assignees.map((assignee, at) =>
                    platformOf(assignee) === null && variantOf(assignee) === null ? (
                      <Chip key={`${assignee.kind}-${at}`} teal={assignee.kind === 'PLATFORM'} onRemove={readOnly ? undefined : () => setAssignees(index, step.assignees.filter((_, position) => position !== at))}>
                        {chipText(assignee, lookups)}
                      </Chip>
                    ) : null
                  )}
                </div>
              )}
              {splitOf(index) && (
                <div className="mt-3 flex flex-col gap-2" data-testid={`${splitOf(index) === 'platform' ? 'brand' : 'type'}-split-${index}`}>
                  <p className="text-xs text-slate-500">
                    {splitOf(index) === 'platform' ? "The PO's brand picks the list: only the people in that brand's list are asked and notified." : hasScopes ? "The request's shipments pick the list: only the people for that shipment type are asked and notified." : "The order's channel picks the list: only the people for that channel are asked and notified. A channel with nobody cannot send requests."}
                  </p>
                  {listsOf(splitOf(index)!).map((list) => {
                    const by = splitOf(index)!
                    return (
                      <div key={list.value} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <span className="w-40 shrink-0 text-[13px] font-semibold text-slate-700">{list.label}</span>
                        {!readOnly && <AddPicker label="+ Add person or department head" options={pickOptions(index, { [by]: list.value })} onAdd={(picked) => addMany(index, picked.map((option) => ({ ...option.assignee, [by]: list.value }) as RuleAssignee))} empty="Everyone is already in this list." width="w-72" />}
                        {step.assignees.map((assignee, at) =>
                          tagOf(assignee, by) === list.value ? (
                            <Chip key={`${list.value}-${assignee.kind}-${at}`} onRemove={readOnly ? undefined : () => setAssignees(index, step.assignees.filter((_, position) => position !== at))}>
                              {chipText(assignee, lookups)}
                            </Chip>
                          ) : null
                        )}
                        {step.assignees.every((assignee) => tagOf(assignee, by) !== list.value) && <span className="text-xs text-slate-400">nobody yet</span>}
                      </div>
                    )
                  })}
                </div>
              )}
              {step.assignees.some((assignee) => assignee.kind === 'PLATFORM') && (
                <p className="mt-2 text-xs text-slate-500">Looks at the products on {rule.where}. Retail only: Retail team. Ecommerce only: Ecommerce team. Both: one from each.</p>
              )}
              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            </div>
            {!lastInStage ? (
              <div className="my-2 flex items-center gap-2 text-[11px] font-bold text-amber-700 before:flex-1 before:border-t before:border-dashed before:border-amber-300 after:flex-1 after:border-t after:border-dashed after:border-amber-300">OR · the request's type picks one</div>
            ) : (
              <>
                {!readOnly && hasScopes && covered.size > 0 && addable.length > 0 && fields.length < 10 && (
                  <div className="mt-2">
                    <Btn onClick={() => insert(index + 1, newStep(addable[0]))}>+ Add rule to this stage</Btn>
                  </div>
                )}
                <div className="my-2 ml-4 text-xs text-slate-400">↓ when approved</div>
              </>
            )}
          </div>
        )
      })}

      {hasScopes && (
        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600" data-testid="route-preview">
          <p className="mb-1 font-semibold text-slate-700">Which steps run</p>
          {[{ label: 'Shipment requests', kind: SHIPMENT }, { label: 'Invoice, PO, Sample requests', kind: others[0] }].map(({ label, kind }) => {
            const route = routeOf(rule, steps, kind)
            return (
              <p key={label}>
                {label}: {route.length ? [...new Set(route.map((i) => `stage ${stageOf(i) + 1}`))].join(' → ') : <span className="text-red-600">no stage, add one</span>}
              </p>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-[13px]">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center ds-circle bg-green-600 text-xs font-bold text-white">✓</span>
        <b>{rule.outcome}</b>
        <span className="text-slate-500">(final outcome, fixed by the action)</span>
      </div>

      {!readOnly && (
        <div className="my-4 flex items-center gap-3">
          <Btn disabled={saving || fields.length >= 10} onClick={() => append(newStep([]))}>
            + Add stage
          </Btn>
          {hasScopes && (
            <Btn disabled={saving || fields.length >= 9} onClick={() => { append(newStep([SHIPMENT])); append(newStep(others)) }}>
              + Add Shipment or Other payments stage
            </Btn>
          )}
          <span className="text-xs text-slate-500">A stage can hold several people. Drag a stage to move it.</span>
        </div>
      )}

      {rule.supportsLateReject && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-[13px] font-semibold text-slate-700">Can still reject after approval</p>
          <p className="mt-1 text-xs text-slate-500">These people keep a Reject button on {rule.where} even once every step approved it. {rule.lateRejectLimit} They need the access this action asks for.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!readOnly && (
              <AddPicker
                label="+ Add person"
                options={lookups.users.filter((user) => !lateIds.includes(user.id)).map((user) => ({ key: `u${user.id}`, label: nameOf(user), hint: 'Person' }))}
                onAdd={(picked) => setLateIds([...lateIds, ...picked.map((option) => Number(option.key.slice(1)))])}
                empty="Everyone is already here."
                width="w-72"
              />
            )}
            {lateIds.map((userId) => (
              <Chip key={userId} onRemove={readOnly ? undefined : () => setLateIds(lateIds.filter((id) => id !== userId))}>
                {nameOf(lookups.users.find((user) => user.id === userId) ?? { id: 0, name: 'Unknown person', email: '' })}
              </Chip>
            ))}
            {lateIds.length === 0 && <span className="text-xs text-slate-400">nobody: once approved, it cannot be rejected</span>}
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center gap-3 border-t border-slate-200 pt-4 text-[13px] text-slate-500">
        If any step rejects: <span className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-slate-700">Return to creator, with reason</span> <span className="text-xs">(fixed in v1)</span>
      </div>
    </form>
  )
}

/** Loads one action's rule; the editor mounts only once the rule is here, so its form starts from it. */
const RuleLoader: React.FC<{ guard: React.MutableRefObject<EditorGuard | null>; actionKey: string; lookups: Lookups; readOnly: boolean; slots: Slots }> = ({ guard, actionKey, lookups, readOnly, slots }) => {
  const { data: rule, isLoading, isError } = useGetApprovalRuleQuery(actionKey)
  if (isLoading) return <Loading />
  if (isError || !rule) return <p className="text-sm text-red-600">Could not load this rule.</p>
  return <RuleEditor guard={guard} key={`${rule.key}-${JSON.stringify(rule.steps)}`} rule={rule} lookups={lookups} readOnly={readOnly} slots={slots} />
}

/** Approval rules tab: the actions on the left, the chain of the selected one on the right. */
export const RulesTab: React.FC<{ slots: Slots }> = ({ slots }) => {
  const canEdit = useAppAbility().can('write', 'settings:approvals')
  const { data: actions = [], isLoading } = useGetApprovalActionsQuery()
  const { data: users = [] } = useGetApprovalUsersQuery()
  const { data: departments = [] } = useGetDepartmentsQuery()
  const [selected, setSelected] = useState<string | null>(null)
  const guard = useRef<EditorGuard | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [savingPending, setSavingPending] = useState(false)
  const lookups = useMemo(() => ({ users, departments }), [users, departments])

  if (isLoading) return <Loading />
  // The first rule in the design's order is open until another is picked
  const first = [...actions].filter((action) => action.available).sort((x, y) => rank(GROUP_ORDER, x.group) - rank(GROUP_ORDER, y.group) || rank(ACTION_ORDER, x.key) - rank(ACTION_ORDER, y.key))[0]
  const key = selected ?? first?.key
  const groups = [...new Set(actions.map((action) => action.group))].sort((x, y) => rank(GROUP_ORDER, x) - rank(GROUP_ORDER, y))

  const stay = () => { if (!savingPending) setPending(null) }
  const goPending = () => { setSelected(pending); setPending(null) }
  const saveAndGo = async () => {
    setSavingPending(true)
    const ok = await guard.current?.save()
    setSavingPending(false)
    if (ok) goPending()
    else setPending(null) // the editor shows what is wrong
  }

  return (
    <>
    <TwoPane
      width={250}
      side={
        <>
          {groups.map((group) => (
            <div key={group}>
              <SideTitle>{group}</SideTitle>
              {actions
                .filter((action) => action.group === group)
                .sort((x, y) => rank(ACTION_ORDER, x.key) - rank(ACTION_ORDER, y.key))
                .map((action) => (
                  <SideItem key={action.key} active={key === action.key} disabled={!action.available} onClick={() => (action.key === key ? undefined : guard.current?.dirty ? setPending(action.key) : setSelected(action.key))}>
                    <span className="min-w-0 flex-1">{action.label}</span>
                    {action.available ? <Tag tone={action.steps ? 'green' : 'slate'}>{action.steps ? `${action.steps} step${action.steps === 1 ? '' : 's'}` : 'none'}</Tag> : <Tag>soon</Tag>}
                  </SideItem>
                ))}
            </div>
          ))}
          <p className="mt-4 px-2 text-xs leading-snug text-slate-500">&quot;none&quot; = today&apos;s behavior: all holders of the page permission are notified.</p>
        </>
      }
    >
      {key ? <RuleLoader guard={guard} actionKey={key} lookups={lookups} readOnly={!canEdit} slots={slots} /> : <p className="text-sm text-slate-500">No approvable actions yet.</p>}
    </TwoPane>
    <UnsavedChangesDialog isOpen={pending !== null} subject="This rule" destination="another rule" saving={savingPending} onStay={stay} onDiscard={goPending} onSave={() => void saveAndGo()} />
    </>
  )
}
