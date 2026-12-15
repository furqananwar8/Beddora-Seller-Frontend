import React from 'react'

/** A table inside a modal at a fixed height: many rows scroll in here (the header stays put) instead of stretching the modal. */
export const ModalTableScroll: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="max-h-[60vh] overflow-auto [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:bg-surface [&_tfoot_td]:sticky [&_tfoot_td]:bottom-0 [&_tfoot_td]:bg-surface">{children}</div>
)

/** Amounts keep their currency and figure on one line (the modal is wide enough for it). */
export const AMOUNT_CELL = 'whitespace-nowrap tabular-nums'
