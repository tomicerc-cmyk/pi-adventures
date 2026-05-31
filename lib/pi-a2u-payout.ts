/**
 * App-to-user (A2U) payout via Pi Platform API — shared by payout and withdraw routes.
 */

const PI_PAYMENTS_BASE = "https://api.minepi.com/v2/payments"

export type A2UPayoutParams = {
  apiKey: string
  userUid: string
  amount: number
  memo?: string
  metadata?: Record<string, unknown>
}

export type A2UPayoutResult =
  | { ok: true; paymentId: string; txid: string; payment: unknown }
  | { ok: false; status: number; error: string; details?: string; paymentId?: string; txid?: string }

export async function executeA2UPayout(params: A2UPayoutParams): Promise<A2UPayoutResult> {
  const { apiKey, userUid, amount, memo, metadata } = params

  const createBody = {
    payment: {
      amount,
      memo: memo ?? "Pi Adventures withdrawal",
      metadata: metadata ?? { gameId: "pi-adventures", type: "wallet_withdraw" },
      uid: userUid,
    },
  }

  const createResponse = await fetch(PI_PAYMENTS_BASE, {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(createBody),
  })

  const createResponseText = await createResponse.text()

  if (!createResponse.ok) {
    return {
      ok: false,
      status: createResponse.status,
      error: "Failed to create A2U payment",
      details: createResponseText,
    }
  }

  let paymentData: { identifier?: string }
  try {
    paymentData = JSON.parse(createResponseText)
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Invalid response from Pi API",
      details: createResponseText,
    }
  }

  const paymentId = paymentData.identifier
  if (!paymentId) {
    return {
      ok: false,
      status: 500,
      error: "Pi API did not return payment identifier",
      details: createResponseText,
    }
  }

  const approveResponse = await fetch(`${PI_PAYMENTS_BASE}/${paymentId}/approve`, {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
  })

  const approveResponseText = await approveResponse.text()

  if (!approveResponse.ok) {
    await fetch(`${PI_PAYMENTS_BASE}/${paymentId}/cancel`, {
      method: "POST",
      headers: { Authorization: `Key ${apiKey}` },
    })
    return {
      ok: false,
      status: approveResponse.status,
      error: "Failed to approve A2U payment",
      details: approveResponseText,
      paymentId,
    }
  }

  let txid: string | null = null
  const maxAttempts = 30
  const pollInterval = 2000

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, pollInterval))

    const statusResponse = await fetch(`${PI_PAYMENTS_BASE}/${paymentId}`, {
      method: "GET",
      headers: { Authorization: `Key ${apiKey}` },
    })

    if (!statusResponse.ok) continue

    const statusData = await statusResponse.json()
    if (statusData.transaction?.txid) {
      txid = statusData.transaction.txid
      break
    }
    if (statusData.status?.cancelled) {
      return {
        ok: false,
        status: 400,
        error: "Payment was cancelled",
        paymentId,
      }
    }
  }

  if (!txid) {
    return {
      ok: false,
      status: 202,
      error: "Transaction not confirmed in time",
      paymentId,
    }
  }

  const completeResponse = await fetch(`${PI_PAYMENTS_BASE}/${paymentId}/complete`, {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ txid }),
  })

  if (!completeResponse.ok) {
    const errorText = await completeResponse.text()
    return {
      ok: false,
      status: completeResponse.status,
      error: "Failed to complete A2U payment",
      details: errorText,
      paymentId,
      txid,
    }
  }

  const completedPayment = await completeResponse.json()
  return { ok: true, paymentId, txid, payment: completedPayment }
}
