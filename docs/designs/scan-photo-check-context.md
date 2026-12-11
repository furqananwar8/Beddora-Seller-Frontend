# Scan photo check: context and decisions

Companion to `scan-photo-check-design.pdf` (built from `_build-scan-photo-check.js`).

## Goal
When a UPC is scanned, the worker photographs the unit and the system tells how closely it matches the product's catalog image, as a percentage.

## Findings (both repos)
- Scanning is UPC text only (handheld / keyboard wedge / Web Serial); no camera code in the web app.
- Scans: `scan-queue.ts` -> `scanSessionService.flush()` -> `product-catalog.ts` (UPC or ASIN to PO product to stock item); stored in `ScanSessionScan`; sources plug in as `ScanSource` strategies.
- Images: `PoProduct.photoKey` (JPG/PNG via `fileStorage`), `Product.imageUrl` (Amazon). Scan flags already take photo attachments.
- Existing "ai-agent" service (`AI_AGENT_URL`, `modules/ai/ai.service.ts`) is a CPU-hosted chat model, one request at a time, text screen Q&A. Whether its model accepts images is unknown, so it is not the main path.

## Decisions
- Capture from the TC57 camera, then an Upload button on each SKU line (file input with `capture`).
- One photo per SKU, each submitted and checked separately; the API returns `matchPercent`.
- Live status over SSE on the session's existing live channel: uploaded, reading, comparing, verdict.
- Image work runs in our own BullMQ worker (`tesseract.js` for text, `@xenova/transformers` CLIP for the look score). No AI agent or external service; a hosted model could be added later as one more matcher.
- Low match = warning only; it never blocks closing a session.
- Catalog images are read-only: users cannot change or re-upload them. Verified scan photos may be kept by the system as extra references.
- Scenarios: container receiving and returns, together.
- Rollout: shadow mode, measure accuracy, then verdicts and `IMAGE_MISMATCH` flags.

## Open
- Server CPU/memory for the models (about 1 GB for the worker is an unmeasured estimate).
- Whether the ai-agent's model accepts images (if so, it could be an optional matcher for the Review band).

Accuracy figures in the PDF are estimates, not measurements.
