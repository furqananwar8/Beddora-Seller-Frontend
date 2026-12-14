import { useCallback } from 'react'
import {
  useApprovePaymentRequestMutation,
  useRejectPaymentRequestMutation,
  useSubmitPaymentRequestMutation,
  useWithdrawPaymentRequestMutation,
  useDeletePaymentRequestMutation,
} from '@/services/api/finance.api'
import { useFinanceFeedback } from '../shared/useFinanceFeedback'
import { formatRequestNo } from '../shared/format'

/** Approve / reject / withdraw / resubmit with toasts; each resolves true when the API accepted it. */
export function useRequestActions() {
  const { success, failure } = useFinanceFeedback()
  const [approveMutation, approveState] = useApprovePaymentRequestMutation()
  const [rejectMutation, rejectState] = useRejectPaymentRequestMutation()
  const [withdrawMutation, withdrawState] = useWithdrawPaymentRequestMutation()
  const [submitMutation, submitState] = useSubmitPaymentRequestMutation()
  const [deleteMutation, deleteState] = useDeletePaymentRequestMutation()

  const approve = useCallback(
    async (id: number, note?: string, mentions?: number[]) => {
      try {
        await approveMutation({ id, note: note?.trim() || undefined, mentions }).unwrap()
        success(`${formatRequestNo(id)} approved`)
        return true
      } catch (error) {
        failure(error, 'Could not approve the request')
        return false
      }
    },
    [approveMutation, success, failure]
  )

  const reject = useCallback(
    async (id: number, reason: string, afterApproval = false, mentions?: number[]) => {
      try {
        await rejectMutation({ id, reason, afterApproval, mentions }).unwrap()
        success(afterApproval ? `${formatRequestNo(id)} rejected and sent back to its requester` : `${formatRequestNo(id)} rejected`)
        return true
      } catch (error) {
        failure(error, 'Could not reject the request')
        return false
      }
    },
    [rejectMutation, success, failure]
  )

  const withdraw = useCallback(
    async (id: number) => {
      try {
        await withdrawMutation(id).unwrap()
        success(`${formatRequestNo(id)} returned to Draft. Edit it and submit it again.`)
        return true
      } catch (error) {
        failure(error, 'Could not resubmit the request')
        return false
      }
    },
    [withdrawMutation, success, failure]
  )

  const resubmit = useCallback(
    async (id: number) => {
      try {
        await submitMutation({ id }).unwrap()
        success(`${formatRequestNo(id)} sent for approval`)
        return true
      } catch (error) {
        failure(error, 'Could not submit the request')
        return false
      }
    },
    [submitMutation, success, failure]
  )

  /** Deletes an unprocessed request; the server explains (toast) when it was already approved or paid. */
  const remove = useCallback(
    async (id: number) => {
      try {
        await deleteMutation(id).unwrap()
        success(`${formatRequestNo(id)} deleted`)
        return true
      } catch (error) {
        failure(error, `Could not delete ${formatRequestNo(id)}`)
        return false
      }
    },
    [deleteMutation, success, failure]
  )

  return {
    approve,
    remove,
    deleting: deleteState.isLoading,
    reject,
    withdraw,
    resubmit,
    busy: approveState.isLoading || rejectState.isLoading || withdrawState.isLoading || submitState.isLoading,
    rejecting: rejectState.isLoading,
  }
}
