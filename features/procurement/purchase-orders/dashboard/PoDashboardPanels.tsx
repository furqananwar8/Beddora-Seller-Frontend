import React, { useState } from "react";
import Link from "next/link";
import {
  StatusBadge,
  type StatusTone,
} from "@/components/status-badge/StatusBadge";
import type { PoDestination, PoStatus } from "@/services/api/procurement.api";
import { DESTINATION_LABEL, PO_STATUS_META } from "../../shared/poMeta";
import { formatCompactMoney, MoneyLines } from "./money";
import { poListHref, type PoListLink } from "./poListLink";
import { SectionCard } from "./SectionCard";
import type { PoDashboardData } from "./types";

const BASE = "/dashboard/procurement/purchase-orders";
const num = (value: number) => value.toLocaleString("en-US");
const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center justify-between gap-3 border-b border-border py-1.5 text-sm last:border-0">
    {children}
  </div>
);
const PoLink: React.FC<{ id: number; poNo: string }> = ({ id, poNo }) => (
  <Link
    target="_blank"
    rel="noopener noreferrer"
    href={`${BASE}/${id}`}
    className="font-mono text-xs text-primary-600 hover:underline"
  >
    {poNo}
  </Link>
);
/** Opens the list tab with these filters already applied. */
const ListLink: React.FC<{
  link: PoListLink;
  className?: string;
  children: React.ReactNode;
}> = ({ link, className, children }) => (
  <Link
    target="_blank"
    rel="noopener noreferrer"
    href={poListHref(link)}
    className={className ?? "hover:underline"}
  >
    {children}
  </Link>
);
const More: React.FC<{ count: number; shown: number; link?: PoListLink }> = ({
  count,
  shown,
  link,
}) =>
  count > shown ? (
    <p className="mt-1 text-xs text-text-muted">
      {link ? (
        <ListLink link={link}>+{count - shown} more · view all</ListLink>
      ) : (
        `+${count - shown} more`
      )}
    </p>
  ) : null;
const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm text-text-muted">{children}</p>
);

const PIPELINE: PoStatus[] = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "IN_PROGRESS",
  "READY_TO_SHIP",
  "PARTIALLY_PACKED",
  "FULLY_PACKED",
  "PARTIALLY_SHIPPED",
  "FULLY_SHIPPED",
  "RECEIVED",
];

export const PipelineCard: React.FC<{ data: PoDashboardData }> = ({ data }) => (
  <SectionCard
    title="PO pipeline"
    subtitle="open POs by status"
    data={data.pipeline}
  >
    {() => (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-10">
        {PIPELINE.map((status) => (
          <Link
            key={status}
            target="_blank"
            rel="noopener noreferrer"
            href={poListHref({ statuses: [status], open: "OPEN" })}
            className="rounded-lg border border-border px-2 py-2 text-center transition-shadow hover:shadow-md"
          >
            <div className="text-lg font-bold text-text-primary">
              {data.pipeline?.counts[status] ?? 0}
            </div>
            <div className="text-[10px] uppercase leading-tight text-text-muted">
              {PO_STATUS_META[status].label}
            </div>
          </Link>
        ))}
      </div>
    )}
  </SectionCard>
);

export const UnpaidCard: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const unpaid = data.unpaid;
  return (
    <SectionCard
      title="Unpaid POs"
      subtitle="approved POs and what is still owed"
      data={unpaid}
    >
      {() => (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-sm">
            <ListLink link={{ paymentStatuses: ["UNPAID", "NONE"], open: "OPEN" }}>
              <b className="text-lg">{unpaid!.unpaid.count}</b>{" "}
              <span className="text-text-muted">unpaid</span>
              <MoneyLines
                money={unpaid!.unpaid.money}
                className="font-semibold"
              />
            </ListLink>
            <ListLink
              link={{ paymentStatuses: ["PARTIALLY_PAID"], open: "OPEN" }}
            >
              <b className="text-lg">{unpaid!.partial.count}</b>{" "}
              <span className="text-text-muted">partially paid</span>
              <MoneyLines
                money={unpaid!.partial.money}
                className="font-semibold"
              />
            </ListLink>
            <ListLink link={{ paymentStatuses: ["PAID"], open: "OPEN" }}>
              <b className="text-lg">{unpaid!.paid.count}</b>{" "}
              <span className="text-text-muted">paid</span>
            </ListLink>
          </div>
          {unpaid!.top.length === 0 ? (
            <Empty>No unpaid approved POs.</Empty>
          ) : (
            unpaid!.top.map((po) => (
              <Row key={po.id}>
                <PoLink id={po.id} poNo={po.poNo} />
                <span className="min-w-0 flex-1 truncate text-text-muted">
                  {po.supplier}
                </span>
                <b>{formatCompactMoney(po.amount, po.currency)}</b>
                <StatusBadge
                  label={po.requestCount ? "REQUESTED" : "NO REQUEST"}
                  tone={po.requestCount ? "warning" : "neutral"}
                />
              </Row>
            ))
          )}
        </>
      )}
    </SectionCard>
  );
};

/** The list filter nearest each packing stage; "packed, not in a container" can only be narrowed to the statuses that can hold such units. */
const STAGE_LINKS: Record<string, PoListLink> = {
  NOT_PACKED: { statuses: ["IN_PROGRESS", "READY_TO_SHIP"] },
  PARTIALLY_PACKED: { statuses: ["PARTIALLY_PACKED"] },
  FULLY_PACKED: { statuses: ["FULLY_PACKED"] },
  PACKED_NOT_BOOKED: {
    statuses: ["PARTIALLY_PACKED", "FULLY_PACKED", "PARTIALLY_SHIPPED"],
    open: "OPEN",
  },
  PARTIALLY_SHIPPED: { statuses: ["PARTIALLY_SHIPPED"] },
  FULLY_SHIPPED: { statuses: ["FULLY_SHIPPED"] },
};

const STAGES: Record<
  string,
  { label: string; tone: StatusTone; hint?: string }
> = {
  NOT_PACKED: { label: "NOT PACKED", tone: "neutral" },
  PARTIALLY_PACKED: { label: "PARTIALLY PACKED", tone: "warning" },
  FULLY_PACKED: { label: "FULLY PACKED", tone: "success" },
  PACKED_NOT_BOOKED: {
    label: "PACKED, NOT IN A CONTAINER",
    tone: "warning",
    hint: "packed units not yet on a container",
  },
  PARTIALLY_SHIPPED: { label: "PARTIALLY SHIPPED", tone: "info" },
  FULLY_SHIPPED: { label: "FULLY SHIPPED", tone: "success" },
};

export const PackingCard: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <SectionCard
      title="Packing and container booking"
      subtitle="approved POs by packing stage"
      data={data.packing}
    >
      {() => (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase text-text-muted">
              <th className="pb-1 font-semibold">Stage</th>
              <th className="pb-1 text-right font-semibold">POs</th>
              <th className="pb-1 text-right font-semibold">Units</th>
              <th className="pb-1 text-right font-semibold">Value</th>
            </tr>
          </thead>
          <tbody>
            {data.packing!.stages.map((row) => {
              const meta = STAGES[row.stage] ?? {
                label: row.stage,
                tone: "neutral" as StatusTone,
              };
              return (
                <React.Fragment key={row.stage}>
                  <tr
                    className={
                      row.stage === "PACKED_NOT_BOOKED"
                        ? "bg-warning-50"
                        : undefined
                    }
                  >
                    <td className="py-1.5">
                      <ListLink link={STAGE_LINKS[row.stage] ?? {}}>
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </ListLink>
                      {meta.hint && (
                        <div className="text-[11px] text-text-muted">
                          {meta.hint}
                        </div>
                      )}
                    </td>
                    <td className="py-1.5 text-right font-semibold">
                      {row.count > 0 ? (
                        <button
                          type="button"
                          aria-expanded={open === row.stage}
                          onClick={() =>
                            setOpen(open === row.stage ? null : row.stage)
                          }
                          className="text-primary-600 hover:underline"
                        >
                          {row.count}
                        </button>
                      ) : (
                        row.count
                      )}
                    </td>
                    <td className="py-1.5 text-right">
                      {row.stage === "NOT_PACKED"
                        ? num(row.ofUnits)
                        : row.stage.endsWith("SHIPPED") ||
                            row.stage.startsWith("PARTIALLY")
                          ? `${num(row.units)} of ${num(row.ofUnits)}`
                          : num(row.units)}
                    </td>
                    <td className="py-1.5 text-right">
                      <MoneyLines money={row.value} className="items-end" />
                    </td>
                  </tr>
                  {open === row.stage && (
                    <tr>
                      <td colSpan={4} className="pb-2">
                        {row.pos.map((po) => (
                          <Row key={po.id}>
                            <PoLink id={po.id} poNo={po.poNo} />
                            <span className="min-w-0 flex-1 truncate text-text-muted">
                              {po.supplier}
                            </span>
                            <b>{formatCompactMoney(po.amount, po.currency)}</b>
                          </Row>
                        ))}
                        <More
                          count={row.count}
                          shown={row.pos.length}
                          link={STAGE_LINKS[row.stage]}
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </SectionCard>
  );
};

export const EtdCard: React.FC<{ data: PoDashboardData }> = ({ data }) => (
  <SectionCard
    title="ETD alerts"
    subtitle="open POs not yet shipped"
    data={data.etd}
  >
    {() => (
      <>
        <Row>
          <ListLink link={{ etdAlerts: ["OVERDUE"] }}>
            <StatusBadge label="OVERDUE" tone="danger" />
          </ListLink>
          <b>{data.etd!.overdue}</b>
        </Row>
        <Row>
          <ListLink link={{ etdAlerts: ["SOON"] }}>
            <StatusBadge label="≤ 10 DAYS" tone="warning" />
          </ListLink>
          <b>{data.etd!.soon}</b>
        </Row>
        <Row>
          <ListLink link={{ etdAlerts: ["OK"] }}>
            <StatusBadge label="> 10 DAYS" tone="info" />
          </ListLink>
          <b>{data.etd!.ok}</b>
        </Row>
      </>
    )}
  </SectionCard>
);

export const DestinationsCard: React.FC<{ data: PoDashboardData }> = ({
  data,
}) => (
  <SectionCard
    title="By destination"
    subtitle="approved in the period"
    data={data.destinations}
  >
    {() =>
      Object.entries(data.destinations!.destinations).length === 0 ? (
        <Empty>Nothing approved in this period.</Empty>
      ) : (
        Object.entries(data.destinations!.destinations).map(
          ([destination, entry]) => (
            <Row key={destination}>
              <span>
                <ListLink
                  link={{ destinations: [destination as PoDestination] }}
                >
                  {DESTINATION_LABEL[destination as PoDestination] ??
                    destination}
                </ListLink>{" "}
                <span className="text-text-muted">· {entry.count} POs</span>
              </span>
              <MoneyLines
                money={entry.value}
                className="items-end font-semibold"
              />
            </Row>
          ),
        )
      )
    }
  </SectionCard>
);

export const SuppliersCard: React.FC<{ data: PoDashboardData }> = ({
  data,
}) => (
  <SectionCard
    title="Top suppliers"
    subtitle="approved in the period · by number of POs"
    data={data.suppliers}
  >
    {() =>
      data.suppliers!.suppliers.length === 0 ? (
        <Empty>Nothing approved in this period.</Empty>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase text-text-muted">
              <th className="pb-1 font-semibold">Supplier</th>
              <th className="pb-1 text-right font-semibold">POs</th>
              <th className="pb-1 text-right font-semibold">Value</th>
              <th className="pb-1 text-right font-semibold">Paid</th>
              <th className="pb-1 text-right font-semibold">Days to approve</th>
            </tr>
          </thead>
          <tbody>
            {data.suppliers!.suppliers.map((supplier) => (
              <tr key={supplier.id} className="border-t border-border">
                <td className="max-w-[16rem] truncate py-1.5">
                  <ListLink link={{ supplierIds: [supplier.id] }}>
                    {supplier.name}
                  </ListLink>
                </td>
                <td className="py-1.5 text-right">{supplier.count}</td>
                <td className="py-1.5 text-right">
                  <MoneyLines money={supplier.value} className="items-end" />
                </td>
                <td className="py-1.5 text-right">
                  <StatusBadge
                    label={`${supplier.paidPercent}%`}
                    tone={
                      supplier.paidPercent >= 90
                        ? "success"
                        : supplier.paidPercent >= 50
                          ? "warning"
                          : "danger"
                    }
                  />
                </td>
                <td className="py-1.5 text-right">{supplier.avgApproveDays}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    }
  </SectionCard>
);

export const ApprovalSpeedCard: React.FC<{ data: PoDashboardData }> = ({
  data,
}) => (
  <SectionCard
    title="Approval speed"
    subtitle="created → approved"
    data={data["approval-speed"]}
  >
    {() => {
      const speed = data["approval-speed"]!;
      return (
        <div className="flex gap-6">
          <div>
            <b className="text-xl">{speed.avgDays} days</b>
            <div className="text-xs text-text-muted">average</div>
          </div>
          <div>
            <b className="text-xl">
              {speed.slow} / {speed.approved}
            </b>
            <div className="text-xs text-text-muted">took over 5 days</div>
          </div>
          <div>
            <b className="text-xl">{speed.rejected}</b>
            <div className="text-xs text-text-muted">rejected</div>
          </div>
        </div>
      );
    }}
  </SectionCard>
);

export const ActionLists: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const lists = data.lists;
  return (
    <>
      <SectionCard
        title="Waiting for approval"
        subtitle={lists ? `${lists.pending.count}` : undefined}
        data={lists}
      >
        {() =>
          lists!.pending.count === 0 ? (
            <Empty>Nothing waiting.</Empty>
          ) : (
            <>
              {lists!.pending.items.map((po) => (
                <Row key={po.id}>
                  <PoLink id={po.id} poNo={po.poNo} />
                  <span className="min-w-0 flex-1 truncate text-text-muted">
                    {po.supplier}
                  </span>
                  <StatusBadge
                    label={`${po.days} DAYS`}
                    tone={po.days > 5 ? "warning" : "neutral"}
                  />
                </Row>
              ))}
              <More
                count={lists!.pending.count}
                shown={lists!.pending.items.length}
                link={{ statuses: ["PENDING_APPROVAL"] }}
              />
            </>
          )
        }
      </SectionCard>
      <SectionCard
        title="Approved, no payment request"
        subtitle={lists ? `${lists.noRequest.count}` : undefined}
        data={lists}
      >
        {() =>
          lists!.noRequest.count === 0 ? (
            <Empty>Every approved PO has a payment request.</Empty>
          ) : (
            <>
              {lists!.noRequest.items.map((po) => (
                <Row key={po.id}>
                  <PoLink id={po.id} poNo={po.poNo} />
                  <span className="min-w-0 flex-1 truncate text-text-muted">
                    {po.supplier}
                  </span>
                  <b>{formatCompactMoney(po.amount, po.currency)}</b>
                </Row>
              ))}
              <More
                count={lists!.noRequest.count}
                shown={lists!.noRequest.items.length}
              />
            </>
          )
        }
      </SectionCard>
      <SectionCard
        title="ETD overdue"
        subtitle={lists ? `${lists.overdue.count}` : undefined}
        data={lists}
      >
        {() =>
          lists!.overdue.count === 0 ? (
            <Empty>Nothing overdue.</Empty>
          ) : (
            <>
              {lists!.overdue.items.map((po) => (
                <Row key={po.id}>
                  <PoLink id={po.id} poNo={po.poNo} />
                  <span className="min-w-0 flex-1 truncate text-text-muted">
                    {po.supplier}
                  </span>
                  <StatusBadge label={`${po.days} DAYS`} tone="danger" />
                </Row>
              ))}
              <More
                count={lists!.overdue.count}
                shown={lists!.overdue.items.length}
                link={{ etdAlerts: ["OVERDUE"] }}
              />
            </>
          )
        }
      </SectionCard>
    </>
  );
};

export const PaymentsDueCard: React.FC<{ data: PoDashboardData }> = ({
  data,
}) => (
  <SectionCard
    title="Payments still to request"
    subtitle="the advance first, then the balance, as each PO's terms say"
    data={data["payments-due"]}
  >
    {() => {
      const due = data["payments-due"]!;
      return due.count === 0 ? (
        <Empty>Nothing left to request.</Empty>
      ) : (
        <>
          <div className="mb-2 flex items-center gap-3 text-sm">
            <b>{due.count} POs</b>
            <MoneyLines money={due.money} className="font-semibold" />
          </div>
          {due.items.map((item) => (
            <Row key={item.id}>
              <PoLink id={item.id} poNo={item.poNo} />
              <span className="min-w-0 flex-1 truncate text-text-muted">
                {item.part} · {item.term}
              </span>
              <b>{formatCompactMoney(item.amount, item.currency)}</b>
            </Row>
          ))}
          <More count={due.count} shown={due.items.length} />
        </>
      );
    }}
  </SectionCard>
);
