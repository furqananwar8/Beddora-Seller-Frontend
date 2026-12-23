import { baseApi } from "./baseApi";
import { Envelope, unwrap } from "./finance.api";

export type ExportFormat = "xlsx" | "csv" | "pdf";

/** Keys of the reports the API can export (`POST /exports`). */
export type ExportReport =
  | "profit-by-product"
  | "profit-by-product-v2"
  | "inventory-planner"
  | "products-cogs"
  | "channel-report-listings"
  | "channel-report-walmart-raw"
  | "channel-report-temu-raw"
  | "break-even-analysis"
  | "sku-binding-history"
  | "thrive-orders"
  | "purchase-orders"
  | "purchase-order-pdf"
  | "scan-handover"
  | "packaging-list-pdf"
  | "sku-landed"
  | "containers"
  | "container-cost-analysis"
  | "channel-invp"
  | "partner-aging"
  | "inventory-aging"
  | "cashflow-planning"
  | "sku-mapping"
  | "warehouse-inventory"
  | "inventory-reconciliation"
  | "order-invoice-pdf"
  | "inbound-receiving-pdf"
  | "shipment-bol"
  | "payment-process"
  | "payment-requests"
  | "procurement-products"
  | "packaging-lists"
  | "price-analysis"
  | "purchase-invoices"
  | "shipping-orders"
  | "pm-managers";

/** Which rows a table export holds: all of them, or those of pages `fromPage`..`toPage` as the screen pages them. */
export type ExportScope =
  | { mode: "all" }
  | { mode: "pages"; fromPage: number; toPage: number; pageSize: number };

export interface ExportRequest {
  report: ExportReport;
  format: ExportFormat;
  /** The same filters the report's table sends to its own endpoint. */
  filters: Record<string, unknown>;
  /** Tables only; every row when left out. */
  scope?: ExportScope;
}

/** What asking for an export gets back: a build that started, a file already built, or someone else's running build to wait on. */
export interface RequestedExport {
  jobId: string;
  status: "queued" | "running" | "ready";
  fileName?: string;
  downloadPath?: string;
  /** Who is already building this very file (never the caller). */
  startedBy?: string;
}

/** `data` of the `export.ready` / `export.failed` realtime events. */
export type ExportEventData = {
  jobId: string;
  report: ExportReport;
  fileName?: string;
  downloadPath?: string;
  /** `export.progress` only: how far the build has got. */
  percent?: number;
  stage?: string;
  note?: string;
};

export const exportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    requestExport: builder.mutation<RequestedExport, ExportRequest>({
      query: (body) => ({ url: "/exports", method: "POST", body }),
      transformResponse: (response: Envelope<RequestedExport>) =>
        unwrap(response),
    }),
  }),
});

export const { useRequestExportMutation } = exportsApi;
