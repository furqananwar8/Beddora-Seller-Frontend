'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { FILL_TOGGLE, FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { ExportExcelButton } from '@/components/export-button/ExportExcelButton'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { MultiSelectInput } from '@/components/multi-select-input/MultiSelectInput'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { Button } from '@/design-system/buttons'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import {
  useArchivePoProductMutation,
  useDeletePoProductMutation,
  useGetPoProductsQuery,
  useGetPoProductSummaryQuery,
  type CategoryRef,
  type PoProduct,
  type ProductTag,
} from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { LaunchPlanModal } from '../po-forecast/LaunchPlanModal'
import { CategorySelect } from '../shared/CategorySelect'
import { CategoriesModal } from './CategoriesModal'
import { ProductImportButton } from './import/ProductImportButton'
import { MARKETPLACES } from './productForm'
import { ProductsTable } from './ProductsTable'

const BASE = '/dashboard/procurement/products'
import { usePageSize } from '@/hooks/usePageSize'
const PAGE_SIZE = 20

type TagFilter = 'ALL' | ProductTag

const TAG_OPTIONS: Array<{ value: TagFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PARENT', label: 'Parent' },
  { value: 'VARIATION', label: 'Variation' },
]

interface Filters extends Record<string, unknown> {
  search: string
  category: CategoryRef | null
  color: string | null
  tag: TagFilter
  /** Marketplace codes; every marketplace picked means no filter. */
  marketplaces: string[]
}

const ALL_MARKETPLACE_CODES: string[] = MARKETPLACES.map((market) => market.value)
const MARKETPLACE_OPTIONS = MARKETPLACES.map((market) => ({ id: market.value, name: market.label }))

const DEFAULT_FILTERS: Filters = { search: '', category: null, color: null, tag: 'ALL', marketplaces: ALL_MARKETPLACE_CODES }

const ALL_COLORS = 'All colors'

export const ProductsScreen: React.FC = () => {
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const router = useRouter()
  const ability = useAppAbility()
  const canWrite = ability.can('write', 'procurement:products')
  const canPlanLaunch = ability.can('write', 'procurement:po-forecast')
  const { success, failure } = useApiFeedback()
  const [planFor, setPlanFor] = useState<number | null>(null)

  const [page, setPage] = useState(1)

  const pageSize = usePageSize(PAGE_SIZE)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { applied, draft, setDraft } = filters
  const debouncedSearch = applied.search.trim()

  const { data, isLoading, isFetching, isError } = useGetPoProductsQuery({
    page,
    limit: pageSize,
    search: debouncedSearch,
    categoryId: applied.category?.id,
    color: applied.color ?? undefined,
    tag: applied.tag,
    // Every marketplace (or none) picked is the same as not filtering
    marketplace: applied.marketplaces.length > 0 && applied.marketplaces.length < ALL_MARKETPLACE_CODES.length ? applied.marketplaces : undefined,
  })
  const { data: summary } = useGetPoProductSummaryQuery()
  const exportFilters = {
    search: debouncedSearch || undefined,
    categoryId: applied.category?.id,
    color: applied.color ?? undefined,
    tag: applied.tag,
    marketplace: applied.marketplaces.length > 0 && applied.marketplaces.length < ALL_MARKETPLACE_CODES.length ? applied.marketplaces : undefined,
  }

  const [managingCategories, setManagingCategories] = useState(false)
  const [archiving, setArchiving] = useState<PoProduct | null>(null)
  const [archive, { isLoading: archivingBusy }] = useArchivePoProductMutation()

  const [deleting, setDeleting] = useState<PoProduct | null>(null)
  const [deleteProduct, { isLoading: deletingBusy }] = useDeletePoProductMutation()

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await deleteProduct(deleting.id).unwrap()
      success(`${deleting.ref} deleted`)
      setDeleting(null)
    } catch (error) {
      // A product that purchase orders or packaging lists use is refused with the reason; the dialog stays open
      failure(error, 'Could not delete the product')
    }
  }

  const confirmArchive = async () => {
    if (!archiving) return
    try {
      await archive(archiving.id).unwrap()
      success(`${archiving.ref} archived`)
      setArchiving(null)
    } catch (error) {
      failure(error, 'Could not archive the product')
    }
  }

  const filtered = Boolean(debouncedSearch) || filters.appliedCount > 0
  const colors = [ALL_COLORS, ...(summary?.colors ?? [])]

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Products</h1>
          {summary && (
            <p className="text-sm text-text-muted">
              {summary.masters} master {summary.masters === 1 ? 'product' : 'products'} · {summary.variations} {summary.variations === 1 ? 'variation' : 'variations'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportExcelButton report="procurement-products" filters={exportFilters} noun="products export" paging={data} />
          {canWrite && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setManagingCategories(true)}>
                Categories
              </Button>
              <ProductImportButton />
              <Link href={`${BASE}/new`} className="ds-button ds-button-primary ds-button-sm">
                + New product
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <FilterBar pendingCount={filters.changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="products-search">
              <input
                id="products-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                placeholder="Name, variant name, SKU, UPC or ASIN"
                className="ds-input ds-input-default rounded-lg"
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Category" htmlFor="products-category">
              <CategorySelect
                id="products-category"
                allowAll
                value={filters.draft.category}
                onChange={(category) => filters.setDraft('category', category)}
                highlighted={filters.changed.has('category')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Color" htmlFor="products-color">
              <SearchableSelect<string>
                id="products-color"
                value={filters.draft.color ?? ALL_COLORS}
                onChange={(color) => filters.setDraft('color', color === ALL_COLORS ? null : color)}
                options={colors}
                getKey={(color) => color}
                getLabel={(color) => color}
                searchPlaceholder="Search colors..."
                highlighted={filters.changed.has('color')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Marketplace">
              {/* The same dropdown the settlement report filters marketplaces with */}
              <div className={cn('rounded-lg', filters.changed.has('marketplaces') && 'ring-1 ring-primary-500')}>
                <MultiSelectInput
                  title="Marketplace"
                  options={MARKETPLACE_OPTIONS}
                  value={filters.draft.marketplaces}
                  onChange={(value) => filters.setDraft('marketplaces', ALL_MARKETPLACE_CODES.filter((code) => value.includes(code)))}
                />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Tag">
              <SegmentedToggle<TagFilter>
                ariaLabel="Tag"
                value={filters.draft.tag}
                onChange={(tag) => filters.setDraft('tag', tag)}
                options={TAG_OPTIONS}
                className={cn(FILL_TOGGLE, filters.changed.has('tag') && 'ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-380px)] overflow-auto">
          <ProductsTable
            rows={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            filtered={filtered}
            canWrite={canWrite}
            onEdit={(row) => router.push(`${BASE}/${row.parentId ?? row.id}`)}
            onAddVariation={(row) => router.push(`${BASE}/${row.id}?addVariation=1`)}
            onDuplicate={(row) => router.push(`${BASE}/new?from=${row.id}`)}
            onArchive={setArchiving}
            onDelete={setDeleting}
            onLaunchPlan={canPlanLaunch ? (row) => setPlanFor(row.id) : undefined}
          />
        </div>
        {data && (
          <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="masters" />
        )}
      </div>

      <LaunchPlanModal productId={planFor} onClose={() => setPlanFor(null)} />

      {canWrite && <CategoriesModal isOpen={managingCategories} onClose={() => setManagingCategories(false)} />}

      <ConfirmDialog
        isOpen={archiving !== null}
        title={archiving?.tag === 'VARIATION' ? 'Archive variation' : 'Archive product'}
        confirmLabel="Archive"
        tone="danger"
        busy={archivingBusy}
        onConfirm={confirmArchive}
        onClose={() => setArchiving(null)}
      >
        {archiving?.tag === 'VARIATION' ? (
          <p>
            <strong>{archiving.variantName ?? archiving.ref}</strong> will leave the product list and every product picker. Its SKU stays reserved.
          </p>
        ) : (
          <p>
            <strong>{archiving?.name}</strong> and all of its variations will leave the product list and every product picker. Their SKUs stay reserved.
          </p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={deleting !== null}
        title={deleting?.tag === 'VARIATION' ? 'Delete variation' : 'Delete product'}
        confirmLabel="Delete"
        tone="danger"
        busy={deletingBusy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      >
        {deleting?.tag === 'VARIATION' ? (
          <p>
            <strong>{deleting.variantName ?? deleting.ref}</strong> will be deleted permanently. This cannot be undone. A variation that is on a purchase order, packaging list or invoice cannot be deleted; archive it instead.
          </p>
        ) : (
          <p>
            <strong>{deleting?.name}</strong> and all of its variations will be deleted permanently. This cannot be undone. A product that is on a purchase order, packaging list or invoice cannot be deleted; archive it instead.
          </p>
        )}
      </ConfirmDialog>
    </Container>
  )
}
