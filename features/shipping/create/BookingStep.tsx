'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { Alert } from '@/design-system/alerts'
import { Button } from '@/design-system/buttons'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import type { ShipFromOption } from '../types'
import { bookedMessage, claimAnnouncement, failedMessage, SELF_HANDLED_CODES } from '../bookingAnnounce'
import { useBookingJob } from './useBookingJob'
import { useLabelFormats } from '../shared/useLabelFormats'
import { CartonIllustration } from '../shared/CartonIllustration'
import { SectionCard } from '../shared/Card'
import { PriceBreakdownTable } from '../shared/PriceBreakdownTable'
import { CarrierLogo } from '../shared/CarrierLogo'
import { RadioCards } from '../shared/RadioCards'
import { PLATFORM_LABEL, INCOTERM_META, money, transitDays } from '../shippingMeta'
import type { BookingJobDto, ChannelOrderRef, LabelFormat, ParcelShipmentDto, Rate, ShipmentChannelRef } from '../types'
import { numberOf, UNITS, type WizardStep } from './shipmentForm'
import type { ShipmentFormValues } from './shipmentSchema'
import { WizardFooter } from './WizardFooter'

interface BookingStepProps {
  values: ShipmentFormValues
  labelFormat: LabelFormat | null
  onLabelFormatChange: (format: LabelFormat) => void
  /** Back to a step (Edit links, Back to rates). */
  onGoTo: (step: WizardStep) => void
  shipFrom: ShipFromOption
  rate: Rate
  quoteId: string
  onBooked: (shipment: ParcelShipmentDto) => void
  /** 409 QUOTE_EXPIRED: back to Rates, re-quoted. */
  onQuoteExpired: () => void
  /** Stallion rejects some addresses by their type: flips residential/business and quotes again. */
  onToggleResidential?: () => void
  /** Booking a channel order: sent with the booking, and the order is marked shipped on its channel. */
  order?: ChannelOrderRef
  /** A manual shipment: the platform and marketplace it is for. */
  channel?: ShipmentChannelRef
  /** The order's unit numbers this booking covers; omitted = every unit still free. */
  units?: number[]
  /** 409 ORDER_NOT_BOOKABLE: the order was booked, shipped or cancelled meanwhile. */
  onOrderNotBookable?: () => void
  /** Offer Edit links back to Address Info / Shipment Info (the manual flow has them). */
  editable?: boolean
}


/** One review block with an Edit link back to its step. */
const ReviewItem: React.FC<{ label: string; onEdit?: () => void; children: React.ReactNode }> = ({ label, onEdit, children }) => (
  <div className="text-sm leading-6">
    <div className="flex items-center gap-2 text-xs text-text-muted">
      {label}
      {onEdit && (
        <button type="button" onClick={onEdit} className="text-primary-600 underline">
          Edit
        </button>
      )}
    </div>
    {children}
  </div>
)

/** Step 4: review, label format, price, and Book & buy label. */
export const BookingStep: React.FC<BookingStepProps> = ({ values, labelFormat: picked, onLabelFormatChange, onGoTo, shipFrom, rate, quoteId, onBooked, onQuoteExpired, onToggleResidential, order, channel, units: unitNos, onOrderNotBookable, editable = true }) => {
  const { failure, info, success } = useApiFeedback()
  // Booking buys postage, so the button only asks; the booking is started once it is confirmed in the dialog
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState<BookingJobDto | null>(null)
  // One key per attempt (quote, rate, format): a retry of the same attempt resends it, so it can't book twice
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const idempotencyKey = (signature: string) => {
    if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() }
    return attempt.current.key
  }

  // The booking runs on the server: this follows it, and finds it again after a refresh (see useBookingJob)
  const { begin, running: isLoading } = useBookingJob({
    order,
    onBooked: (shipment, job) => {
      attempt.current = null
      if (claimAnnouncement(job)) success(bookedMessage(job))
      onBooked(shipment)
    },
    onFailed: (job) => {
      attempt.current = null // a retry is a new attempt, not a replay of this failed one
      setFailed(job)
      if (job.error?.status === 409 && job.error.code === 'QUOTE_EXPIRED') {
        info('The quote expired, so the rates are fetched again. Pick the service once more.')
        onQuoteExpired()
      } else if (onOrderNotBookable && job.error?.status === 409 && job.error.code === 'ORDER_NOT_BOOKABLE') {
        failure(null, job.error.message || 'This order can no longer be booked')
        onOrderNotBookable()
      } else if (claimAnnouncement(job)) failure(null, failedMessage(job))
    },
  })
  const formats = useLabelFormats(rate.provider)
  const labelFormat = formats.some((option) => option.id === picked) ? picked : null

  // Default to the provider's first format until one is picked
  useEffect(() => {
    if (!labelFormat && formats[0]) onLabelFormatChange(formats[0].id)
  }, [labelFormat, formats, onLabelFormatChange])

  const submit = async () => {
    if (!labelFormat) return
    const body = { quoteId, rateId: rate.rateId, labelFormat, order, channel, units: unitNos }
    setFailed(null)
    try {
      await begin(body, idempotencyKey(JSON.stringify(body)))
      info('Booking started. You can leave this page: you will be told here when it is done.')
    } catch (err) {
      // The booking didn't start (validation, permission, another booking of this order running)
      attempt.current = null
      failure(err, 'Could not start the booking')
    }
  }

  const confirmBooking = async () => {
    setConfirming(false)
    await submit()
  }

  const edit = (step: WizardStep) => () => onGoTo(step)
  const editTo = (step: WizardStep) => (editable ? edit(step) : undefined)
  const units = UNITS[values.units]
  const pkg = values.pkg
  const unitCount = values.products.reduce((sum, item) => sum + (numberOf(item.quantity) ?? 0), 0)
  const declared = values.products.reduce((sum, { quantity, customs }) => sum + (numberOf(customs.unitValue) ?? 0) * (numberOf(quantity) ?? 0), 0)
  const declaredCurrency = values.products[0]?.customs.currency
  const { shipTo } = values
  const days = transitDays(rate)

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <SectionCard title="Review" subtitle={editable ? 'click a section to edit it' : undefined}>
            <div className="grid gap-4 sm:grid-cols-2">
              {channel && (
                <ReviewItem label="Sales channel" onEdit={editTo(0)}>
                  <b>{PLATFORM_LABEL[channel.channel]}</b> · {channel.market === 'us' ? 'USA' : 'Canada'}
                </ReviewItem>
              )}
              <ReviewItem label="From" onEdit={editTo(0)}>
                <b>{shipFrom.label}</b>
                <br />
                {[shipFrom.addressLine1, shipFrom.addressLine2, `${shipFrom.city} ${shipFrom.stateOrProvinceCode ?? ''} ${shipFrom.postalCode}`, shipFrom.countryCode].filter(Boolean).join(', ')}
              </ReviewItem>
              <ReviewItem label="To" onEdit={editTo(0)}>
                <b>{shipTo.name}</b> · {shipTo.residential ? 'residential' : 'business'}
                <br />
                {[shipTo.address1, shipTo.address2, `${shipTo.address.city} ${shipTo.address.province} ${shipTo.address.postalCode}`, shipTo.address.country].filter(Boolean).join(', ')}
              </ReviewItem>
              <ReviewItem label="Package" onEdit={editTo(1)}>
                <div className="flex items-center gap-3">
                  <CartonIllustration bare length={numberOf(pkg.length)} width={numberOf(pkg.width)} height={numberOf(pkg.height)} unit={units.length} className="h-14 w-20 shrink-0" />
                  <span>
                    <b>
                      {pkg.length} × {pkg.width} × {pkg.height} {units.length.toLowerCase()} · {pkg.weight} {units.weight.toLowerCase()}
                    </b>
                    <span className="block text-xs text-text-muted">
                      Qty {unitCount} · {values.products.length} {values.products.length === 1 ? 'SKU' : 'SKUs'}
                      {declared > 0 && declaredCurrency && ` · declared ${money(declared, declaredCurrency)}`}
                    </span>
                  </span>
                </div>
              </ReviewItem>
              <ReviewItem label="Options" onEdit={editTo(1)}>
                {values.incoterm} ({INCOTERM_META[values.incoterm].description.toLowerCase()}) · Pickup {values.pickupDate}
                <br />
                {[values.signature && 'Signature', values.insurance && `Insurance CAD ${values.insurance}`, values.reference && `Ref ${values.reference}`].filter(Boolean).join(' · ') || <span className="text-text-muted">No extras</span>}
              </ReviewItem>
            </div>
          </SectionCard>

          <SectionCard title="Label format" subtitle="can be changed again when re-printing">
            {formats.length === 0 ? (
              <p className="text-sm text-text-muted">Loading the formats this provider supports…</p>
            ) : (
              <RadioCards
                name="label-format"
                ariaLabel="Label format"
                options={formats.map((option) => ({ value: option.id, title: option.label, description: option.description }))}
                value={labelFormat}
                onChange={onLabelFormatChange}
              />
            )}
          </SectionCard>
        </div>

        <SectionCard
          title={
            <span className="flex items-center gap-3">
              <CarrierLogo carrier={rate.carrier} provider={rate.provider} />
              <span>
                {rate.serviceName}
                <span className="block text-xs font-normal text-text-muted">
                  {rate.providerLabel}
                  {days && ` · ${days} working days`}
                </span>
              </span>
            </span>
          }
        >
          <PriceBreakdownTable price={rate} incoterm={values.incoterm} total={rate.total} currency={rate.currency} />
          {isLoading && (
            <Alert variant="info" className="mt-3">
              Booking in progress. This can take a little while; it keeps going if you refresh or leave the page.
            </Alert>
          )}
          {failed && !isLoading && !SELF_HANDLED_CODES.includes(failed.error?.code ?? '') && (
            <Alert variant="danger" className="mt-3">
              {failed.error?.message ?? 'The booking did not go through.'} Trying again is safe: it won&apos;t book twice.
              {rate.provider === 'stallion' && onToggleResidential && (
                <Button size="sm" variant="outline" className="mt-2 block" onClick={onToggleResidential}>
                  Set address to {shipTo.residential ? 'business' : 'residential'} &amp; get rates again
                </Button>
              )}
            </Alert>
          )}
          <Button className="mt-4 w-full" onClick={() => setConfirming(true)} isLoading={isLoading} disabled={!labelFormat || isLoading}>
            Book &amp; buy label · {money(rate.total, rate.currency)}
          </Button>
          <p className="mt-2 text-xs text-text-muted">Quotes are valid for 30 minutes; an expired one is fetched again automatically.</p>
        </SectionCard>
      </div>

      <ConfirmDialog
        isOpen={confirming}
        title="Book this shipment?"
        confirmLabel={`Yes, book · ${money(rate.total, rate.currency)}`}
        onConfirm={() => void confirmBooking()}
        onClose={() => setConfirming(false)}
      >
        <p>
          Are you sure you want to book <strong>{rate.serviceName}</strong> with {rate.providerLabel} for <strong>{money(rate.total, rate.currency)}</strong>? This buys the label and charges your carrier account.
        </p>
        <p className="mt-2 text-xs text-text-muted">
          To {shipTo.name}, {shipTo.address.city} {shipTo.address.province}. Nothing is booked unless you confirm.
        </p>
      </ConfirmDialog>

      <WizardFooter
        start={
          <Button variant="outline" onClick={edit(2)}>
            Back to rates
          </Button>
        }
      >
        {null}
      </WizardFooter>
    </>
  )
}
