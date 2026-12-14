'use client'

import { MentionTextarea } from '@/components/mention-textarea/MentionTextarea'
import { useEffect, useMemo, useRef, useState } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { Button } from '@/design-system/buttons'
import { Input, Select } from '@/design-system/inputs'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useDebounce } from '@/utils/debounce'
import {
  useCreateManualReturnMutation,
  useGetManualReturnInventoryItemsQuery,
  useGetManualReturnOptionsQuery,
  useGetManualReturnOrdersQuery,
  useGetManualReturnProductsQuery,
  useLazyGetManualReturnOrderLinesQuery,
  type ManualReturnInventoryItem,
  type ManualReturnMetadata,
  type ManualReturnOrder,
  type ManualReturnOrderLine,
  type ManualReturnOrderOption,
  type ManualReturnProduct,
} from '@/services/api/barcode.api'

/** A plain channel return (FBA: pick the listing) or a return for a seller-fulfilled order (FBM: pick the order, its lines come with it). */
type ReturnKind = 'FBA' | 'FBM'
const KINDS: Array<{ value: ReturnKind; label: string }> = [
  { value: 'FBA', label: 'Channel return (FBA)' },
  { value: 'FBM', label: 'Order return (FBM)' },
]

interface Props {
  onClose: () => void
}

const digits = (value: string) => value.replace(/[^0-9]/g, '')
const count = (value: string) => Number(digits(value)) || 0
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The order picked in the select: one of the shipped orders listed, or an order number typed in because the channel does not list it. */
type PickedOrder = { orderId: string; ref: string; typed: boolean; units?: number; skus?: string[]; orderDate?: string }

/** One returned product with its own counts. FBA rows pick a mapped listing, rows of a picked order come from the order, typed-order rows pick one of our products. */
interface Item {
  key: string
  /** FBA: the picked listing. Picked order: the order's line. */
  product: ManualReturnProduct | null
  /** Typed order: one of our own products. */
  internal: ManualReturnInventoryItem | null
  /** Picked order: how many units are still out, which caps the return. */
  remaining: number | null
  ordered: number | null
  mapped: boolean
  units: string
  damaged: string
}

const blankItem = (key: string): Item => ({ key, product: null, internal: null, remaining: null, ordered: null, mapped: true, units: '1', damaged: '0' })

const lineItem = (line: ManualReturnOrderLine): Item => ({
  key: line.channelSku,
  product: { channelSku: line.channelSku, name: line.name, components: line.components },
  internal: null,
  remaining: line.remaining,
  ordered: line.ordered,
  mapped: line.mapped,
  // Everything still out comes back unless the person lowers it or removes the line
  units: String(line.remaining),
  damaged: '0',
})

/** A line of a picked order that can be returned at all. */
const returnable = (item: Item) => item.mapped && (item.remaining ?? 1) > 0

const itemProblem = (item: Item, mode: 'FBA' | 'ORDER' | 'TYPED'): string | null => {
  const units = count(item.units)
  if (mode === 'TYPED' ? !item.internal : !item.product) return mode === 'TYPED' ? 'Pick the returned product from our inventory' : 'Pick the returned product'
  if (units < 1) return 'Enter how many units came back, or remove the line'
  if (item.remaining !== null && units > item.remaining) return `Only ${plural(item.remaining, 'unit')} left to return on this order`
  if (count(item.damaged) > units) return 'More units are marked damaged than came back'
  return null
}

/** What the units become in our own inventory: each mapped product × its quantity per channel unit, sellable and damaged apart. */
function MappingPreview({ components, units, damaged }: { components: Array<{ sku: string; quantity: number }>; units: number; damaged: number }) {
  const sellable = Math.max(units - damaged, 0)
  return (
    <div className="rounded-lg border border-border bg-secondary-50 px-3 py-2 text-xs">
      <div className="mb-1 font-semibold text-text-secondary">Internal inventory this updates</div>
      {components.map((component) => (
        <div key={component.sku} className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-text-primary">
            {component.sku}
            {component.quantity !== 1 ? <span className="text-text-muted"> · {component.quantity} per unit</span> : null}
          </span>
          <span>
            <b className="text-success-700">+{sellable * component.quantity} sellable</b>
            {damaged > 0 && (
              <>
                {' · '}
                <b className="text-danger-600">+{damaged * component.quantity} damaged</b>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

/** The three counts of one returned item. */
function Counts({ item, onChange }: { item: Item; onChange: (patch: Partial<Item>) => void }) {
  const unitCount = count(item.units)
  const damagedCount = count(item.damaged)
  const sellableCount = unitCount - damagedCount
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Input
        label="Units returned"
        inputMode="numeric"
        value={item.units}
        onChange={(event) => onChange({ units: digits(event.target.value) })}
        error={item.remaining !== null && unitCount > item.remaining ? `Only ${item.remaining} left` : undefined}
      />
      <Input label="How many were damaged?" inputMode="numeric" value={item.damaged} onChange={(event) => onChange({ damaged: digits(event.target.value) })} error={damagedCount > unitCount ? 'More than came back' : undefined} />
      <div>
        <div className="ds-input-label">Sellable · what is left</div>
        <div className={`flex h-10 items-center rounded-lg border border-border bg-secondary-50 px-3 text-sm font-bold ${sellableCount < 0 ? 'text-danger-600' : 'text-success-700'}`}>{Math.max(sellableCount, 0)}</div>
      </div>
    </div>
  )
}

/** A line of the picked order: its units (editable, up to what is still out), the mapping it lands on, and an ✕ to leave it out of the return. */
function OrderLineRow({ item, onChange, onRemove }: { item: Item; onChange: (patch: Partial<Item>) => void; onRemove: () => void }) {
  const product = item.product!
  const ok = returnable(item)
  return (
    <div className={`space-y-3 rounded-xl border p-4 ${ok ? 'border-border bg-surface' : 'border-border bg-secondary-50 opacity-70'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-text-primary">{product.name}</div>
          <div className="font-mono text-xs text-text-muted">
            {product.channelSku} · ordered {item.ordered}, {item.remaining} left to return
          </div>
        </div>
        <button type="button" onClick={onRemove} aria-label={`Leave ${product.channelSku} out of this return`} title="Leave this item out of the return" className="shrink-0 rounded-md px-2 py-1 text-lg leading-none text-text-muted hover:bg-danger-50 hover:text-danger-600">
          ✕
        </button>
      </div>
      {!item.mapped ? (
        <p className="text-sm font-medium text-danger-600">Not mapped to our products in SKU Mapping, so it cannot go back into inventory. Map it first, or leave it out.</p>
      ) : item.remaining === 0 ? (
        <p className="text-sm text-text-muted">Every unit of this line has already been returned.</p>
      ) : (
        <>
          <Counts item={item} onChange={onChange} />
          <MappingPreview components={product.components} units={count(item.units)} damaged={count(item.damaged)} />
        </>
      )}
    </div>
  )
}

/** A product of ours put back for an order the channel does not list: searched in our inventory. */
function InternalRow({ index, item, onChange, onRemove }: { index: number; item: Item; onChange: (patch: Partial<Item>) => void; onRemove?: () => void }) {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search.trim(), 300)
  const { data, isFetching } = useGetManualReturnInventoryItemsQuery(item.internal ? skipToken : { search: debounced })
  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-text-primary">
          Product {index + 1} <span className="font-normal text-text-muted">· from our inventory</span>
        </div>
        {onRemove && (
          <button type="button" onClick={onRemove} className="text-sm font-medium text-text-muted underline hover:text-danger-600">
            Remove
          </button>
        )}
      </div>
      {item.internal ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-success-200 bg-success-50 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-success-800">{item.internal.name}</div>
            <div className="font-mono text-xs text-success-700">{item.internal.sku}</div>
          </div>
          <button type="button" onClick={() => onChange({ internal: null })} className="shrink-0 text-sm font-medium text-text-muted underline hover:text-text-primary">
            Change
          </button>
        </div>
      ) : (
        <>
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search our inventory by SKU or name" />
          <div className="max-h-56 overflow-auto rounded-lg border border-border">
            {isFetching && !data ? (
              <div className="flex justify-center p-4">
                <Spinner size="sm" />
              </div>
            ) : !data?.length ? (
              <p className="p-4 text-sm text-text-muted">No product matches.</p>
            ) : (
              data.map((entry) => (
                <button key={entry.sku} type="button" onClick={() => onChange({ internal: entry })} className="block w-full border-b border-border px-4 py-2.5 text-left last:border-0 hover:bg-secondary-50">
                  <div className="text-sm font-medium text-text-primary">{entry.name}</div>
                  <div className="font-mono text-xs text-text-muted">{entry.sku}</div>
                </button>
              ))
            )}
          </div>
        </>
      )}
      <Counts item={item} onChange={onChange} />
      {item.internal && <MappingPreview components={[{ sku: item.internal.sku, quantity: 1 }]} units={count(item.units)} damaged={count(item.damaged)} />}
    </div>
  )
}

/** An FBA return row: pick one of the channel's mapped listings, then the counts. */
function ListingRow({ index, item, channel, marketplace, taken, onChange, onRemove }: { index: number; item: Item; channel: string; marketplace: string; taken: Set<string>; onChange: (patch: Partial<Item>) => void; onRemove?: () => void }) {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search.trim(), 300)
  const { product } = item
  const { data, isFetching } = useGetManualReturnProductsQuery(channel && marketplace && !product ? { channel, marketplace, search: debounced } : skipToken)
  const products = data?.filter((entry) => !taken.has(entry.channelSku))
  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-text-primary">
          Product {index + 1} <span className="font-normal text-text-muted">· the channel&apos;s listings that are mapped to our products</span>
        </div>
        {onRemove && (
          <button type="button" onClick={onRemove} className="text-sm font-medium text-text-muted underline hover:text-danger-600">
            Remove
          </button>
        )}
      </div>
      {product ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-success-200 bg-success-50 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-success-800">{product.name}</div>
            <div className="truncate font-mono text-xs text-success-700">
              {product.channelSku} → {product.components.map((component) => `${component.sku} × ${component.quantity}`).join(', ')}
            </div>
          </div>
          <button type="button" onClick={() => onChange({ product: null })} className="shrink-0 text-sm font-medium text-text-muted underline hover:text-text-primary">
            Change
          </button>
        </div>
      ) : (
        <>
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by SKU" />
          <div className="max-h-56 overflow-auto rounded-lg border border-border">
            {isFetching && !data ? (
              <div className="flex justify-center p-4">
                <Spinner size="sm" />
              </div>
            ) : !products?.length ? (
              <p className="p-4 text-sm text-text-muted">{debounced ? 'No mapped listing matches.' : 'No mapped listings for this channel and marketplace. Map them in SKU Mapping first.'}</p>
            ) : (
              products.map((entry) => (
                <button key={entry.channelSku} type="button" onClick={() => onChange({ product: entry })} className="block w-full border-b border-border px-4 py-2.5 text-left last:border-0 hover:bg-secondary-50">
                  <div className="text-sm font-medium text-text-primary">{entry.name}</div>
                  <div className="font-mono text-xs text-text-muted">
                    {entry.channelSku}
                    {entry.components.length > 1 ? ` · ${entry.components.length} products` : ''}
                  </div>
                </button>
              ))
            )}
          </div>
        </>
      )}
      <Counts item={item} onChange={onChange} />
      {product && <MappingPreview components={product.components} units={count(item.units)} damaged={count(item.damaged)} />}
    </div>
  )
}

/**
 * A return entered by hand, for returned items that match nothing by UPC.
 * - Channel return (FBA): pick the channel's mapped listings, with how many units came back and how many were damaged.
 * - Order return (FBM): pick the order from the channel's shipped orders (search by order number). Its lines come in with their ordered
 *   units, each editable (up to what is still out) or removable with ✕, with the internal products they map to. An order the channel
 *   does not list can be typed in; its products are then picked from our inventory.
 * Saving puts the units back into inventory: sellable into the FBM pool, damaged into the damaged bucket.
 */
export function ManualReturnModal({ onClose }: Props) {
  const feedback = useApiFeedback()
  const { data: options, isLoading: loadingOptions } = useGetManualReturnOptionsQuery()
  const [create, { isLoading: saving }] = useCreateManualReturnMutation()
  const [loadOrder, { isFetching: loadingLines }] = useLazyGetManualReturnOrderLinesQuery()

  const [kind, setKind] = useState<ReturnKind>('FBA')
  const [channel, setChannel] = useState('')
  const [marketplace, setMarketplace] = useState('')
  const [picked, setPicked] = useState<PickedOrder | null>(null)
  const [order, setOrder] = useState<ManualReturnOrder | null>(null)
  const nextKey = useRef(1)
  const newKey = () => `row-${nextKey.current++}`
  const [items, setItems] = useState<Item[]>([blankItem('row-0')])
  /** Lines of a picked order the person took out of the return (✕); they can be put back. */
  const [leftOut, setLeftOut] = useState<Item[]>([])
  const [orderSearch, setOrderSearch] = useState('')
  const debouncedOrderSearch = useDebounce(orderSearch.trim(), 300)
  const [remarks, setRemarks] = useState('')
  const [details, setDetails] = useState<ManualReturnMetadata[]>([])

  // start on the first channel and its first marketplace
  useEffect(() => {
    if (options?.length && !channel) {
      setChannel(options[0].id)
      setMarketplace(options[0].markets[0]?.country ?? '')
    }
  }, [options, channel])

  const markets = useMemo(() => options?.find((option) => option.id === channel)?.markets ?? [], [options, channel])
  const { data: orderOptions, isFetching: searchingOrders } = useGetManualReturnOrdersQuery(kind === 'FBM' && channel && marketplace ? { channel, marketplace, search: debouncedOrderSearch } : skipToken)

  const mode: 'FBA' | 'ORDER' | 'TYPED' = kind === 'FBA' ? 'FBA' : picked?.typed ? 'TYPED' : 'ORDER'
  const active = mode === 'ORDER' ? items.filter(returnable) : items
  const problem = active.map((item, index) => ({ index, text: itemProblem(item, mode) })).find((entry) => entry.text)
  const nothingPicked = kind === 'FBM' && !picked
  const nothingToReturn = mode === 'ORDER' && active.length === 0
  const namedDetails = details.filter((detail) => detail.name.trim())

  /** Whatever was picked belongs to the channel, marketplace and kind it was picked under, so changing one starts the picks over. */
  const resetPick = () => {
    setPicked(null)
    setOrder(null)
    setLeftOut([])
    setOrderSearch('')
    setItems([blankItem(newKey())])
  }
  const changeKind = (value: ReturnKind) => {
    setKind(value)
    resetPick()
  }
  const changeChannel = (value: string) => {
    setChannel(value)
    setMarketplace(options?.find((option) => option.id === value)?.markets[0]?.country ?? '')
    resetPick()
  }
  const changeMarketplace = (value: string) => {
    setMarketplace(value)
    resetPick()
  }

  /** An order from the list: its lines come in, each with everything still out. */
  const pickOrder = async (option: ManualReturnOrderOption) => {
    try {
      const found = await loadOrder({ channel, marketplace, orderId: option.orderId }).unwrap()
      setPicked({ orderId: found.orderId, ref: found.ref, typed: false, units: option.units, skus: option.skus, orderDate: option.orderDate })
      setOrder(found)
      setLeftOut([])
      setItems(found.lines.map(lineItem))
    } catch (error) {
      feedback.failure(error, 'Could not open that order')
    }
  }
  /** Nothing in the list: the number typed is taken as the order, and the products are picked from our inventory. */
  const chooseTypedOrder = (text: string) => {
    setPicked({ orderId: text, ref: text, typed: true })
    setOrder(null)
    setLeftOut([])
    setItems([blankItem(newKey())])
  }
  const clearOrder = () => {
    setPicked(null)
    setOrder(null)
    setLeftOut([])
    setItems([blankItem(newKey())])
  }

  const patchItem = (key: string, patch: Partial<Item>) => setItems((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const takeOut = (item: Item) => {
    setItems((rows) => rows.filter((row) => row.key !== item.key))
    setLeftOut((rows) => [...rows, item])
  }
  const putBack = (item: Item) => {
    setLeftOut((rows) => rows.filter((row) => row.key !== item.key))
    setItems((rows) => (order ? [...rows, item].sort((a, b) => order.lines.findIndex((l) => l.channelSku === a.key) - order.lines.findIndex((l) => l.channelSku === b.key)) : [...rows, item]))
  }
  const setDetail = (index: number, patch: Partial<ManualReturnMetadata>) => setDetails((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))

  const rowName = (item: Item) => item.product?.channelSku ?? item.internal?.sku ?? 'the product'

  const save = async () => {
    if (problem || nothingPicked || nothingToReturn) return
    // One request per row; stop at the first failure and keep the rows that did not save, so a retry never doubles a saved one.
    let saved = 0
    let savedUnits = 0
    for (const item of active) {
      try {
        await create({
          channel,
          marketplace,
          ...(mode === 'TYPED' ? { internalSku: item.internal!.sku, orderId: picked!.orderId, typedOrder: true } : { channelSku: item.product!.channelSku }),
          ...(mode === 'ORDER' ? { orderId: picked!.orderId } : {}),
          units: count(item.units),
          damagedUnits: count(item.damaged),
          remarks: remarks.trim() || undefined,
          metadata: namedDetails.map((detail) => ({ name: detail.name.trim(), value: detail.value.trim() })),
        }).unwrap()
        saved += 1
        savedUnits += count(item.units)
      } catch (error) {
        setItems((rows) => rows.filter((row) => !active.slice(0, saved).some((done) => done.key === row.key)))
        if (saved) feedback.success(`${plural(saved, 'return')} recorded before the error`)
        feedback.failure(error, `Could not save ${rowName(item)}`)
        return
      }
    }
    feedback.success(`${plural(saved, 'return')} recorded: ${plural(savedUnits, 'unit')} added to inventory`)
    onClose()
  }

  const saveLabel = saving ? 'Saving…' : active.length > 1 ? `Save ${active.length} returns` : 'Save return'

  return (
    <Modal isOpen onClose={onClose} title="Manual return" size="xl">
      <p className="-mt-2 mb-4 text-sm text-text-muted">For returned items that match nothing by UPC. The units go back into inventory when you save.</p>

      {loadingOptions || !options ? (
        <div className="flex justify-center p-8">
          <Spinner size="sm" />
        </div>
      ) : (
        <div className="space-y-4">
          <div role="radiogroup" aria-label="Kind of return" className="inline-flex rounded-lg border border-border p-0.5">
            {KINDS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={kind === option.value}
                onClick={() => changeKind(option.value)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${kind === option.value ? 'bg-primary-600 text-white' : 'text-text-secondary hover:bg-secondary-50'}`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Channel" value={channel} onChange={(event) => changeChannel(event.target.value)} options={options.map((option) => ({ value: option.id, label: option.label }))} />
            <Select label="Marketplace" value={marketplace} onChange={(event) => changeMarketplace(event.target.value)} options={markets.map((market) => ({ value: market.country, label: `${market.label} (${market.country})` }))} />
          </div>

          {kind === 'FBM' && (
            <div>
              <div className="mb-1 text-sm font-medium text-text-primary">
                Order <span className="font-normal text-text-muted">· search the shipped orders by order number; if it is not listed, use the number you typed</span>
              </div>
              <SearchableSelect<PickedOrder | ManualReturnOrderOption>
                options={(orderOptions ?? []).map((option) => ({ ...option, typed: false }))}
                value={picked ?? null}
                onChange={(option) => (loadingLines ? undefined : void pickOrder(option as ManualReturnOrderOption))}
                getKey={(option) => option.orderId}
                getLabel={(option) => option.ref}
                search={orderSearch}
                onSearchChange={setOrderSearch}
                loading={searchingOrders || loadingLines}
                placeholder="Select an order"
                searchPlaceholder="Order number…"
                emptyText={debouncedOrderSearch ? 'No shipped order matches.' : 'No shipped orders yet.'}
                renderValue={(option) => (
                  <span className="truncate">
                    {option.ref}
                    {(option as PickedOrder).typed ? <span className="text-text-muted"> · entered manually</span> : null}
                  </span>
                )}
                renderOption={(option) => (
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-text-primary">{option.ref}</div>
                    <div className="truncate font-mono text-xs text-text-muted">
                      {option.orderDate ? `${new Date(option.orderDate).toLocaleDateString()} · ` : ''}
                      {plural(option.units ?? 0, 'unit')} · {(option.skus ?? []).slice(0, 3).join(', ')}
                      {(option.skus?.length ?? 0) > 3 ? '…' : ''}
                    </div>
                  </div>
                )}
                footer={(close) =>
                  orderSearch.trim() ? (
                    <button
                      type="button"
                      onClick={() => {
                        chooseTypedOrder(orderSearch.trim())
                        close()
                      }}
                      className="block w-full px-3 py-2 text-left text-sm font-medium text-primary-700 hover:bg-secondary-50"
                    >
                      Not in the list? Use “{orderSearch.trim()}” as the order number
                    </button>
                  ) : null
                }
              />
              {picked && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-semibold text-secondary-600">
                    {picked.typed ? `Order ${picked.ref} (entered manually: not checked against the channel)` : `Order ${picked.ref}${picked.units ? ` · ${plural(picked.units, 'unit')} shipped` : ''}`}
                  </span>
                  <button type="button" onClick={clearOrder} className="font-medium text-text-muted underline hover:text-text-primary">
                    Change order
                  </button>
                </div>
              )}
            </div>
          )}

          {nothingPicked ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-text-muted">Pick the order the items were sent on. Its items come in here for you to adjust.</p>
          ) : (
            <div className="space-y-3">
              {mode === 'ORDER' && (
                <>
                  <p className="text-xs text-text-muted">Every item still out on the order is set to come back in full. Change the units of an item, or press ✕ to leave it out.</p>
                  {items.map((item) => (
                    <OrderLineRow key={item.key} item={item} onChange={(patch) => patchItem(item.key, patch)} onRemove={() => takeOut(item)} />
                  ))}
                  {leftOut.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                      Left out:
                      {leftOut.map((item) => (
                        <button key={item.key} type="button" onClick={() => putBack(item)} className="rounded-full border border-border px-2.5 py-1 font-mono hover:bg-secondary-50" title="Put back in the return">
                          {item.product?.channelSku} ↩
                        </button>
                      ))}
                    </div>
                  )}
                  {nothingToReturn && <p className="text-sm font-medium text-danger-600">Nothing on this order can be returned right now.</p>}
                </>
              )}
              {mode === 'TYPED' &&
                items.map((item, index) => <InternalRow key={item.key} index={index} item={item} onChange={(patch) => patchItem(item.key, patch)} onRemove={items.length > 1 ? () => setItems((rows) => rows.filter((row) => row.key !== item.key)) : undefined} />)}
              {mode === 'FBA' &&
                items.map((item, index) => (
                  <ListingRow
                    key={item.key}
                    index={index}
                    item={item}
                    channel={channel}
                    marketplace={marketplace}
                    taken={new Set(items.filter((other) => other.key !== item.key && other.product).map((other) => other.product!.channelSku))}
                    onChange={(patch) => patchItem(item.key, patch)}
                    onRemove={items.length > 1 ? () => setItems((rows) => rows.filter((row) => row.key !== item.key)) : undefined}
                  />
                ))}
              {mode !== 'ORDER' && (
                <Button type="button" variant="outline" size="sm" onClick={() => setItems((rows) => [...rows, blankItem(newKey())])}>
                  ＋ Add {mode === 'TYPED' ? 'product' : 'another product'}
                </Button>
              )}
            </div>
          )}

          <MentionTextarea scope="manual-return" label={`Remarks (optional) · applied to every product above`} rows={3} value={remarks} onChange={setRemarks} maxLength={1000} />

          <div>
            <div className="mb-1 text-sm font-medium text-text-primary">
              Extra details <span className="font-normal text-text-muted">· optional name and value pairs, e.g. RMA number, carrier, condition notes</span>
            </div>
            <div className="space-y-2">
              {details.map((detail, index) => (
                <div key={index} className="grid grid-cols-[1fr_1.4fr_auto] gap-2">
                  <Input aria-label="Detail name" placeholder="Name" value={detail.name} maxLength={60} onChange={(event) => setDetail(index, { name: event.target.value })} />
                  <Input aria-label="Detail value" placeholder="Value" value={detail.value} maxLength={500} onChange={(event) => setDetail(index, { value: event.target.value })} />
                  <Button type="button" variant="outline" aria-label="Remove detail" onClick={() => setDetails((rows) => rows.filter((_, i) => i !== index))}>
                    ✕
                  </Button>
                </div>
              ))}
              {details.length < 20 && (
                <Button type="button" variant="outline" size="sm" onClick={() => setDetails((rows) => [...rows, { name: '', value: '' }])}>
                  ＋ Add detail
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary-50 p-3 text-sm text-secondary-700">
            {nothingPicked ? (
              'Pick the order first.'
            ) : problem ? (
              `Product ${problem.index + 1}: ${problem.text}`
            ) : (
              <>
                <b className="text-text-primary">On save:</b> {plural(active.length, 'return')} {active.length === 1 ? 'is' : 'are'} recorded and their sellable units go to the FBM pool, damaged ones to the damaged bucket. Each entry is kept with your name and the time.
              </>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void save()} disabled={saving || Boolean(problem) || nothingPicked || nothingToReturn || loadingLines || active.length === 0}>
              {saveLabel}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
