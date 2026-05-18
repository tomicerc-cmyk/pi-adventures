import { NextRequest, NextResponse } from "next/server"

interface PiPaymentDTO {
  identifier: string
  user_uid: string
  amount: number
  memo: string
  metadata: Record<string, unknown>
  from_address: string
  to_address: string
  direction: "user_to_app" | "app_to_user"
  status: {
    developer_approved: boolean
    transaction_verified: boolean
    developer_completed: boolean
    cancelled: boolean
    user_cancelled: boolean
  }
  transaction: {
    txid: string
    verified: boolean
    _link: string
  } | null
  created_at: string
  network: "Pi Testnet" | "Pi Mainnet"
}

export async function POST(request: NextRequest) {
  const PI_API_KEY = process.env.PI_API_KEY

  if (!PI_API_KEY) {
    console.error("[Pi Payments] PI_API_KEY environment variable is not set")
    return NextResponse.json(
      { error: "Server configuration error: PI_API_KEY not set" },
      { status: 500 }
    )
  }

  try {
    const { payment } = await request.json() as { payment: PiPaymentDTO }

    if (!payment || !payment.identifier) {
      return NextResponse.json(
        { error: "Missing or invalid payment data" },
        { status: 400 }
      )
    }

    console.log("[Pi Payments] Handling incomplete payment:", payment.identifier)
    console.log("[Pi Payments] Payment status:", payment.status)

    // If payment needs approval
    if (!payment.status.developer_approved && !payment.status.cancelled && !payment.status.user_cancelled) {
      console.log("[Pi Payments] Approving incomplete payment:", payment.identifier)
      
      const approveResponse = await fetch(
        `https://api.minepi.com/v2/payments/${payment.identifier}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Key ${PI_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      )

      if (!approveResponse.ok) {
        const errorText = await approveResponse.text()
        console.error("[Pi Payments] Failed to approve incomplete payment:", errorText)
        return NextResponse.json(
          { error: "Failed to approve incomplete payment", action: "approve" },
          { status: approveResponse.status }
        )
      }
      
      console.log("[Pi Payments] Incomplete payment approved")
    }

    // If payment has transaction but needs completion
    if (payment.transaction?.txid && !payment.status.developer_completed && !payment.status.cancelled) {
      console.log("[Pi Payments] Completing incomplete payment:", payment.identifier, "txid:", payment.transaction.txid)
      
      const completeResponse = await fetch(
        `https://api.minepi.com/v2/payments/${payment.identifier}/complete`,
        {
          method: "POST",
          headers: {
            Authorization: `Key ${PI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ txid: payment.transaction.txid }),
        }
      )

      if (!completeResponse.ok) {
        const errorText = await completeResponse.text()
        console.error("[Pi Payments] Failed to complete incomplete payment:", errorText)
        return NextResponse.json(
          { error: "Failed to complete incomplete payment", action: "complete" },
          { status: completeResponse.status }
        )
      }
      
      console.log("[Pi Payments] Incomplete payment completed")
    }

    return NextResponse.json({
      success: true,
      message: "Incomplete payment handled",
      paymentId: payment.identifier,
    })
  } catch (error) {
    console.error("[Pi Payments] Error handling incomplete payment:", error)
    return NextResponse.json(
      { error: "Failed to handle incomplete payment" },
      { status: 500 }
    )
  }
}
