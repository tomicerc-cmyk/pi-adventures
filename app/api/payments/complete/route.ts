import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  const PI_API_KEY = process.env.PI_API_KEY

  console.log("[v0] PI_API_KEY present:", !!PI_API_KEY, "length:", PI_API_KEY?.length || 0)

  if (!PI_API_KEY) {
    console.error("[Pi Payments] PI_API_KEY environment variable is not set")
    return NextResponse.json(
      { error: "Server configuration error: PI_API_KEY not set" },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { paymentId, txid } = body

    console.log("[v0] Received complete request, paymentId:", paymentId, "txid:", txid)

    if (!paymentId || typeof paymentId !== "string") {
      console.error("[Pi Payments] Missing or invalid payment ID:", paymentId)
      return NextResponse.json(
        { error: "Missing or invalid payment ID" },
        { status: 400 }
      )
    }

    if (!txid || typeof txid !== "string") {
      console.error("[Pi Payments] Missing or invalid transaction ID:", txid)
      return NextResponse.json(
        { error: "Missing or invalid transaction ID" },
        { status: 400 }
      )
    }

    console.log("[Pi Payments] Completing payment:", paymentId, "txid:", txid)

    // Call Pi Network API to complete the payment
    const piApiUrl = `https://api.minepi.com/v2/payments/${paymentId}/complete`
    console.log("[v0] Calling Pi API:", piApiUrl)

    const piResponse = await fetch(piApiUrl, {
      method: "POST",
      headers: {
        "Authorization": `Key ${PI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ txid }),
    })

    console.log("[v0] Pi API response status:", piResponse.status)

    if (!piResponse.ok) {
      const errorText = await piResponse.text()
      console.error("[Pi Payments] Completion failed:", piResponse.status, errorText)
      return NextResponse.json(
        { 
          error: "Failed to complete payment with Pi Network",
          details: errorText,
          status: piResponse.status
        },
        { status: piResponse.status }
      )
    }

    const paymentData = await piResponse.json()
    console.log("[Pi Payments] Payment completed successfully:", paymentId)
    console.log("[v0] Payment data:", JSON.stringify(paymentData))

    return NextResponse.json({
      success: true,
      payment: paymentData,
    })
  } catch (error) {
    console.error("[Pi Payments] Error completing payment:", error)
    return NextResponse.json(
      { error: "Failed to complete payment", details: String(error) },
      { status: 500 }
    )
  }
}
