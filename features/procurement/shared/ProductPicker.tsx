'use client'

import React, { useEffect, useState } from 'react'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { useGetPoProductOptionsQuery, type PoProduct, type ProductPlatform } from '@/services/api/procurement.api'
import { useDebounce } from '@/utils/debounce'
import { QuickProductModal } from '../products/QuickProductModal'
import { MarketplaceTags, skuFor } from './MarketplaceTags'
import { ProductTagBadge } from './ProductTagBadge'

interface ProductPickerProps {
  id?: string
  /** Products already on the form; they show as ticked. */
  selected: PoProduct[]
  onChange: (products: PoProduct[]) => void
  /** Offers "+ Add new product" (quick create). */
  canCreate?: boolean
  disabled?: boolean
  error?: string
  placeholder?: string
  /** Only products of this platform are listed (a PO is for Ecommerce or Retail). */
  platform?: ProductPlatform
  /** Lists variations only, no parent or standalone product (what a PO orders). */
  variantsOnly?: boolean
}

interface MarketplacePickerProps extends Omit<ProductPickerProps, 'selected' | 'onChange'> {
  /** Products already on the form, each with the marketplace SKU it was picked for. */
  selected: PickedProduct[]
  onChange: (products: PickedProduct[]) => void
}

/** A product picked for one of its marketplace SKUs (null: its main SKU). */
export type PickedProduct = PoProduct & { pickedMarketplace: string | null }

/** One row per marketplace SKU of each product (the first SKU of a marketplace stands for it); a product without marketplace SKUs is one row. */
const perMarketplaceRows = (products: PoProduct[]): PickedProduct[] =>
  products.flatMap((product): PickedProduct[] => {
    const markets = [...new Set((product.skus ?? []).filter((entry) => entry.sku).map((entry) => entry.marketplace))]
    return markets.length === 0 ? [{ ...product, pickedMarketplace: null }] : markets.map((market) => ({ ...product, pickedMarketplace: market }))
  })

const pickKey = (product: PickedProduct) => `${product.id}:${product.pickedMarketplace ?? ''}`

export const productLabel = (product: Pick<PoProduct, 'name' | 'variantName'>): string => product.variantName ?? product.name

/** One product option in every procurement product dropdown: the whole SKU with its markets and tag, the name under it. */
const ProductOption: React.FC<{ product: PoProduct; note?: React.ReactNode; marketplace?: string | null }> = ({ product, note, marketplace }) => (
  <span className="flex items-start gap-3">
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2">
        <span className="break-all font-mono text-xs leading-tight">{skuFor(product, marketplace)}</span>
        <MarketplaceTags product={marketplace ? { marketplace, skus: [] } : product} />
      </span>
      <span className="mt-0.5 block break-words text-xs leading-tight text-text-secondary">{productLabel(product)}</span>
    </span>
    <ProductTagBadge tag={product.tag} />
    {note && <span className="w-12 shrink-0 text-right text-xs text-text-muted">{note}</span>}
  </span>
)

/**
 * Server-searched orderable products, fetched only while the dropdown is open. Every opening asks the server
 * again (a product created or edited meanwhile, here or in another browser tab, must show up in the search).
 */
function useProductOptions(parentsOnly = false, platform?: ProductPlatform, variantsOnly = false) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 250)
  const { data = [], isFetching } = useGetPoProductOptionsQuery({ search: debounced, parentsOnly, variantsOnly, platform }, { skip: !open, refetchOnMountOrArgChange: true, refetchOnFocus: true })
  return { search, setSearch, setOpen, options: data, isFetching }
}

interface ProductSelectProps {
  id?: string
  value: Pick<PoProduct, 'id' | 'ref' | 'name' | 'variantName'> | null
  onChange: (product: PoProduct) => void
  disabled?: boolean
  error?: string
  placeholder?: string
  /** List parent products only (a family is picked first, its variants after). */
  parentsOnly?: boolean
}

/** Parents listed per "Load more". */
const PARENT_PAGE = 20

/** Server-searched parents in pages: the first page on opening or a new search, each "Load more" appends the next. */
function usePagedParentOptions() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [items, setItems] = useState<PoProduct[]>([])
  const debounced = useDebounce(search, 250)
  useEffect(() => setPage(0), [debounced, open])
  const { data, currentData, isFetching } = useGetPoProductOptionsQuery(
    { search: debounced, parentsOnly: true, limit: PARENT_PAGE, offset: page * PARENT_PAGE },
    { skip: !open, refetchOnMountOrArgChange: true }
  )
  useEffect(() => {
    if (currentData) setItems((current) => (page === 0 ? currentData : [...current, ...currentData.filter((item) => !current.some((known) => known.id === item.id))]))
  }, [currentData, page])
  const hasMore = (data?.length ?? 0) === PARENT_PAGE
  return { search, setSearch, setOpen, options: items, isFetching, hasMore, loadMore: () => setPage((current) => current + 1) }
}

/** Pick one product (price analysis): the same search and options as the PO picker; parents load a page at a time. */
export const ProductSelect: React.FC<ProductSelectProps> = ({ id, value, onChange, disabled, error, placeholder = 'Search SKU or product name', parentsOnly }) => {
  const paged = usePagedParentOptions()
  const plain = useProductOptions(false)
  const lookup = parentsOnly ? paged : { ...plain, hasMore: false, loadMore: () => undefined }
  return (
    <SearchableSelect<PoProduct>
      id={id}
      value={value as PoProduct | null}
      onChange={onChange}
      options={lookup.options}
      getKey={(product) => product.id}
      getLabel={(product) => `${product.ref} · ${productLabel(product)}`}
      renderOption={(product) => <ProductOption product={product} />}
      search={lookup.search}
      onSearchChange={lookup.setSearch}
      onOpenChange={lookup.setOpen}
      loading={lookup.isFetching && lookup.options.length === 0}
      placeholder={placeholder}
      searchPlaceholder="SKU or product name..."
      emptyText="No product matches."
      error={error}
      disabled={disabled}
      footer={
        lookup.hasMore ? (
          <button type="button" onClick={lookup.loadMore} disabled={lookup.isFetching} className="block w-full rounded-md px-2 pb-1 pt-2 text-left text-sm font-medium text-primary-600 hover:underline disabled:text-text-muted disabled:no-underline">
            {lookup.isFetching ? 'Loading...' : 'Load more'}
          </button>
        ) : undefined
      }
    />
  )
}

/**
 * The PO's picker: every marketplace SKU of a product is its own row (CA and US apart), so the user picks the one the PO orders.
 * A product is on a PO once, so once one of its rows is ticked the others are disabled.
 */
export const MarketplaceProductPicker: React.FC<MarketplacePickerProps> = ({ id, selected, onChange, canCreate, disabled, error, placeholder = 'Search SKU or name to add products', platform, variantsOnly }) => {
  const lookup = useProductOptions(false, platform, variantsOnly)
  const [creating, setCreating] = useState(false)
  const pickedMarket = new Map(selected.map((product) => [product.id, product.pickedMarketplace]))
  return (
    <>
      <SearchableSelect<PickedProduct>
        id={id}
        multiple
        value={selected}
        onChange={onChange}
        options={perMarketplaceRows(lookup.options)}
        getKey={pickKey}
        getLabel={(product) => `${skuFor(product, product.pickedMarketplace)} ${productLabel(product)}`}
        renderValue={() => placeholder}
        renderOption={(product) => <ProductOption product={product} marketplace={product.pickedMarketplace} note={pickedMarket.get(product.id) === product.pickedMarketplace && pickedMarket.has(product.id) ? 'Added' : undefined} />}
        disabledReason={(product) => pickedMarket.has(product.id) && pickedMarket.get(product.id) !== product.pickedMarketplace && `Added as ${pickedMarket.get(product.id) ?? 'main SKU'}`}
        search={lookup.search}
        onSearchChange={lookup.setSearch}
        onOpenChange={lookup.setOpen}
        loading={lookup.isFetching}
        placeholder={placeholder}
        searchPlaceholder="SKU or product name..."
        emptyText="No product matches."
        error={error}
        disabled={disabled}
        footer={
          canCreate
            ? (close) => (
                <button
                  type="button"
                  onClick={() => {
                    close()
                    setCreating(true)
                  }}
                  className="block w-full rounded-md px-2 pb-1 pt-2 text-left text-sm font-medium text-primary-600 hover:underline"
                >
                  + Add new product
                </button>
              )
            : undefined
        }
      />
      {canCreate && <QuickProductModal isOpen={creating} onClose={() => setCreating(false)} onCreated={(product) => onChange([...selected, ...perMarketplaceRows([product]).slice(0, 1)])} />}
    </>
  )
}

/**
 * Type SKU or name, tick products to add them. Lists what can be ordered: variations and masters
 * without variations, each with its SKU and tag. Shared by every procurement product picker.
 */
export const ProductPicker: React.FC<ProductPickerProps> = ({ id, selected, onChange, canCreate, disabled, error, placeholder = 'Search SKU or name to add products', platform, variantsOnly }) => {
  const lookup = useProductOptions(false, platform, variantsOnly)
  const [creating, setCreating] = useState(false)
  const picked = new Set(selected.map((product) => product.id))

  return (
    <>
      <SearchableSelect<PoProduct>
        id={id}
        multiple
        value={selected}
        onChange={onChange}
        options={lookup.options}
        getKey={(product) => product.id}
        getLabel={(product) => `${product.ref} ${productLabel(product)}`}
        renderValue={() => placeholder}
        renderOption={(product) => <ProductOption product={product} note={picked.has(product.id) ? 'Added' : undefined} />}
        search={lookup.search}
        onSearchChange={lookup.setSearch}
        onOpenChange={lookup.setOpen}
        loading={lookup.isFetching}
        placeholder={placeholder}
        searchPlaceholder="SKU or product name..."
        emptyText="No product matches."
        error={error}
        disabled={disabled}
        footer={
          canCreate
            ? (close) => (
                <button
                  type="button"
                  onClick={() => {
                    close()
                    setCreating(true)
                  }}
                  className="block w-full rounded-md px-2 pb-1 pt-2 text-left text-sm font-medium text-primary-600 hover:underline"
                >
                  + Add new product
                </button>
              )
            : undefined
        }
      />
      {canCreate && <QuickProductModal isOpen={creating} onClose={() => setCreating(false)} onCreated={(product) => onChange([...selected, product])} />}
    </>
  )
}
