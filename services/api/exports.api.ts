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
  | "break-even-analysis"
  | "sku-binding-history"
  | "purchase-orders"
  | "purchase-order-pdf"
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

export interface ExportRequest {
  report: ExportReport;
  format: ExportFormat;
  /** The same filters the report's table sends to its own endpoint. */
  filters: Record<string, unknown>;
}

/** `data` of the `export.ready` / `export.failed` realtime events. */
export type ExportEventData = {
  jobId: string;
  report: ExportReport;
  fileName?: string;
  downloadPath?: string;
};

export const exportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    requestExport: builder.mutation<{ jobId: string }, ExportRequest>({
      query: (body) => ({ url: "/exports", method: "POST", body }),
      transformResponse: (response: Envelope<{ jobId: string }>) =>
        unwrap(response),
    }),
  }),
});

export const { useRequestExportMutation } = exportsApi;
