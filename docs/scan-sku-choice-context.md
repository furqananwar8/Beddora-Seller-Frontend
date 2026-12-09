# Scan: pick the internal SKU per channel SKU

Branch `feature/scan-sku-choice` in both repos (frontend `fbeddora`, backend `bbeddora`). Merged into local `main` in both.
Frontend `main` is pushed (`570555b`). Backend `main` (`0e08fd0`) is **not pushed** (SSH key missing).

## What it does

A channel SKU can be mapped to several internal SKUs (SKU Mapping). When scanning an order:

1. Opening the scan screen asks, per channel SKU, which internal SKU to scan. It asks every time the screen opens.
2. Only the picked SKU takes scans. The other mapped SKUs stay visible with their quantities.
3. Reopening asks again. The same pick shows the earlier count; a new pick starts at 0.
4. Closing scanning records, on the order, which SKU was scanned out of the mapping (the last picked and scanned one) plus the mapping at that time.
5. **SKU Mapping is never changed.** The record is per order only.
6. The Orders UI shows both the mapping and the SKU scanned out of it.

Shared internal SKU across two channel SKUs on one order: one scan line per (channel SKU, internal SKU), picked, counted and recorded for each.

## Backend (`bbeddora`)

- `prisma/schema.prisma`
  - `ScanSessionLine`: `channelSku` NOT NULL default `''`, `choiceGroup`, `selected`, unique `(sessionId, inventoryItemId, channelSku)`.
  - `ScanSessionScan`: `lineId` (FK, SetNull).
  - New `OrderLineMapping` (`order_line_mappings`): `channel, market, orderId, channelSku, components` (scanned), `previous` (mapping at the time), `sessionId, createdById`. Unique `(channel, market, orderId, channelSku)`.
- Migration `20270116000000_scan_choice_order_line_mapping`: additive, backfills `lineId` for existing sessions.
- `src/modules/barcode/sessions/`
  - `scan-line-assignment.ts` (+ test): `assignScan` decides which line a scan counts toward.
  - `scan-session.service.ts`: per-line tally, `selectLine`, `setLineCount`, refusal reason for an unpicked SKU, stock moves aggregated per product, per-line `AppliedLine[]` passed to sources.
  - `scan-source.ts`: `ExpectedLine.choiceGroup`, `AppliedLine`, `ApplyContext.lines`.
  - `fbm-order.scan-source.ts`: marks choice lines and saves the order record on close (OUT).
  - Routes: `/:id/lines/:lineId/{scans,count,select}`.
- `inventory/sku-mapping/order-line-mapping.repository.ts`: `forOrders`, `save`, `overrideKey`.
- `shipping/channel-orders/channel-orders.service.ts`: order lines expose `mappedSkus` and `scannedSkus`.
- `shipping/channel-orders/order-scan-status.ts`: only picked or non-group lines count towards Shipped / Short.

## Frontend (`fbeddora`)

- `features/barcode/session/SkuChoiceDialog.tsx`: per channel SKU radio list, "Continue scanning".
- `ScanSessionModal.tsx`, `scanSession.ts`, `MatchedScans.tsx`: lines keyed by `line.id`, Change link, counts by line.
- `services/api/barcode.api.ts`: `selectScanLine`, `setScanLineCount` and `getScanLineScans` by line id.
- `features/shipping/OrdersTable.tsx`, `OrderDrawer.tsx`, `types.ts`: Mapping and "Scanned out of this mapping" columns.

## Status and open items

- Type-checks clean (backend shows only the `TS6059` rootDir config noise). `assignScan` has 7 passing tests.
- Migration was applied to a scratch copy of the dev DB: all 273 existing counted scans were backfilled, 0 missed or mismatched.
- **Not tested:** the scan flow end to end (pick, scan, close, order record), FBA/WFS/container paths, and the UI in a browser.
- **Not applied anywhere real:** the migration. The dev DB already has some of the columns from an earlier `db push`, so use idempotent SQL there. On the server run `npx prisma migrate deploy`.
- **Known risk:** a channel SKU mapped to several internal SKUs that really ship together (a bundle) now behaves as "pick one", so the unscanned SKU's stock isn't deducted. There is no bundle flag on mappings yet.
- `D:\projects\bbeddora` is still on the old branch `feature/scan-mapped-sku-selection` and carries a copy of the repository file and `OrderLineMapping` model. Discard them when switching to `main`.
- Design PDFs and scripts (`docs/designs/...scan-sku-*`) are untracked in the frontend folder.
