export type ImportStatus = 'PARSING' | 'NEEDS_MAPPING' | 'REVIEW' | 'CREATING' | 'DONE' | 'FAILED'
export type OrderStatus = 'ready' | 'blocked' | 'duplicate' | 'created'
export type LineStatus = 'matched' | 'missing' | 'unknown-internal' | 'qty-mismatch' | 'unmapped'

export interface ManualOrderChannelInfo {
  channel: string
  label: string
  needsMappingFile: boolean
}

export interface ImportFile {
  name: string
  state: 'waiting' | 'reading' | 'done' | 'error'
  pagesRead: number
  parser: string | null
  orders: number
  error: string | null
}

export interface ImportLine {
  productName: string
  upc: string | null
  quantity: number
  platformSku: string | null
  internalSku: string | null
  internalName: string | null
  quantityInFile: number | null
  status: LineStatus
}

export interface ImportOrder {
  orderId: string
  customerOrderId: string | null
  orderDate: string
  shippingMethod: string | null
  shipTo: { name: string; phone: string | null; address1: string; address2: string | null; city: string; province: string; postalCode: string; country: string }
  lines: ImportLine[]
  status: OrderStatus
  reasons: string[]
  warnings: string[]
}

export interface ManualOrderImport {
  id: number
  channel: string
  status: ImportStatus
  needsMappingFile: boolean
  mappingUploaded: boolean
  files: ImportFile[]
  orders: ImportOrder[]
  summary: { total: number; ready: number; blocked: number; duplicate: number; unmapped: number }
  result: { created: number; skipped: number; bound: number } | null
  error: string | null
  createdAt: string
  updatedAt: string
  finishedAt: string | null
}

/** A row of the Custom Orders history. */
export interface ImportSummary {
  id: number
  channel: string
  channelLabel: string
  status: ImportStatus
  fileNames: string[]
  ordersRead: number
  created: number | null
  createdBy: string | null
  createdAt: string
  finishedAt: string | null
}
