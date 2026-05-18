import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  const PI_API_KEY = process.env.PI_API_KEY

  if (!PI_API_KEY) {
    console.error("[Pi Payout] PI_API_KEY environment variable is not set")
    return NextResponse.json(
      { error: "Server configuration error: PI_API_KEY not set" },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { userUid, amount, memo } = body

    if (!userUid || typeof userUid !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid user UID" },
        { status: 400 }
      )
    }

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { error: "Missing or invalid amount" },
        { status: 400 }
      )
    }

    console.log("[Pi Payout] Creating A2U payment:", amount, "Pi to user:", userUid)
    console.log("[Pi Payout] PI_API_KEY present:", !!PI_API_KEY, "length:", PI_API_KEY.length, "starts with:", PI_API_KEY.substring(0, 6) + "...")

    // Step 1: Create the A2U payment via Pi Platform API
    const createBody = {
      payment: {
        amount,
        memo: memo || "Pi Adventures Winner Reward",
        metadata: { gameId: "pi-adventures", type: "winner_payout" },
        uid: userUid,
      },
    }
    console.log("[Pi Payout] Step 1 - Create payment request body:", JSON.stringify(createBody))

    const createResponse = await fetch("https://api.minepi.com/v2/payments", {
      method: "POST",
      headers: {
        "Authorization": `Key ${PI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createBody),
    })

    const createResponseText = await createResponse.text()
    console.log("[Pi Payout] Step 1 - Create response status:", createResponse.status, "body:", createResponseText)

    if (!createResponse.ok) {
      console.error("[Pi Payout] Step 1 FAILED - Create payment error:", createResponse.status, createResponseText)
      return NextResponse.json(
        { error: "Failed to create A2U payment", details: createResponseText },
        { status: createResponse.status }
      )
    }

    let paymentData
    try {
      paymentData = JSON.parse(createResponseText)
    } catch {
      console.error("[Pi Payout] Step 1 FAILED - Could not parse create response as JSON")
      return NextResponse.json(
        { error: "Invalid response from Pi API", details: createResponseText },
        { status: 500 }
      )
    }

    const paymentId = paymentData.identifier
    console.log("[Pi Payout] Step 1 SUCCESS - Payment created with id:", paymentId)

    // Step 2: Approve the payment server-side
    console.log("[Pi Payout] Step 2 - Approving payment:", paymentId)

    const approveResponse = await fetch(
      `https://api.minepi.com/v2/payments/${paymentId}/approve`,
      {
        method: "POST",
        headers: {
          "Authorization": `Key ${PI_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    )

    const approveResponseText = await approveResponse.text()
    console.log("[Pi Payout] Step 2 - Approve response status:", approveResponse.status, "body:", approveResponseText)

    if (!approveResponse.ok) {
      console.error("[Pi Payout] Step 2 FAILED - Approve error:", approveResponse.status, approveResponseText)
      // Cancel the payment if approval fails
      await fetch(`https://api.minepi.com/v2/payments/${paymentId}/cancel`, {
        method: "POST",
        headers: { "Authorization": `Key ${PI_API_KEY}` },
      })
      return NextResponse.json(
        { error: "Failed to approve A2U payment", details: approveResponseText },
        { status: approveResponse.status }
      )
    }

    console.log("[Pi Payout] Step 2 SUCCESS - Payment approved:", paymentId)

    // Step 3: For A2U payments on testnet, the Pi backend handles the blockchain
    // transaction. We need to poll/wait for the transaction to appear, then complete it.
    // The transaction is submitted by the Pi server after approval for A2U payments.
    // We poll the payment status to get the txid.
    let txid: string | null = null
    const maxAttempts = 30
    const pollInterval = 2000 // 2 seconds

    console.log("[Pi Payout] Step 3 - Polling for blockchain transaction (max", maxAttempts, "attempts, interval:", pollInterval, "ms)")

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval))

      const statusResponse = await fetch(
        `https://api.minepi.com/v2/payments/${paymentId}`,
        {
          method: "GET",
          headers: {
            "Authorization": `Key ${PI_API_KEY}`,
          },
        }
      )

      if (!statusResponse.ok) {
        const errText = await statusResponse.text()
        console.error("[Pi Payout] Step 3 - Status check failed, attempt:", attempt + 1, "status:", statusResponse.status, "body:", errText)
        continue
      }

      const statusData = await statusResponse.json()
      console.log(
        "[Pi Payout] Step 3 - Poll attempt",
        attempt + 1,
        "- status:", JSON.stringify(statusData.status),
        "- transaction:", statusData.transaction ? JSON.stringify(statusData.transaction) : "null"
      )

      if (statusData.transaction && statusData.transaction.txid) {
        txid = statusData.transaction.txid
        console.log("[Pi Payout] Transaction found:", txid)
        break
      }

      // If the payment was cancelled, stop polling
      if (statusData.status?.cancelled) {
        console.error("[Pi Payout] Payment was cancelled during polling")
        return NextResponse.json(
          { error: "Payment was cancelled" },
          { status: 400 }
        )
      }
    }

    if (!txid) {
      console.error("[Pi Payout] Transaction not found after polling")
      return NextResponse.json(
        {
          error: "Transaction not confirmed in time",
          paymentId,
          message: "The payment was created and approved but the blockchain transaction was not confirmed yet. It may still complete.",
        },
        { status: 202 }
      )
    }

    // Step 4: Complete the payment
    console.log("[Pi Payout] Step 4 - Completing payment:", paymentId, "with txid:", txid)

    const completeResponse = await fetch(
      `https://api.minepi.com/v2/payments/${paymentId}/complete`,
      {
        method: "POST",
        headers: {
          "Authorization": `Key ${PI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ txid }),
      }
    )

    if (!completeResponse.ok) {
      const errorText = await completeResponse.text()
      console.error("[Pi Payout] Step 4 FAILED - Complete error:", completeResponse.status, errorText)
      return NextResponse.json(
        {
          error: "Failed to complete A2U payment",
          details: errorText,
          paymentId,
          txid,
        },
        { status: completeResponse.status }
      )
    }

    const completedPayment = await completeResponse.json()
    console.log("[Pi Payout] Step 4 SUCCESS - Payment FULLY completed:", paymentId, "txid:", txid, "response:", JSON.stringify(completedPayment))

    return NextResponse.json({
      success: true,
      payment: completedPayment,
      paymentId,
      txid,
    })
  } catch (error) {
    console.error("[Pi Payout] Error:", error)
    return NextResponse.json(
      { error: "Failed to process payout", details: String(error) },
      { status: 500 }
    )
  }
}
