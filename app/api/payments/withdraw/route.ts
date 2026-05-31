import { NextRequest, NextResponse } from "next/server"
import { executeA2UPayout } from "@/lib/pi-a2u-payout"
import { getMinWalletReservePi } from "@/lib/pi-network-config"
import {
  executeOnChainWithdraw,
  isStellarPublicAddress,
  keypairFromAppSeed,
  loadNativeBalancePi,
} from "@/lib/pi-wallet-withdraw"

export const runtime = "nodejs"

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

function checkWithdrawAuth(request: NextRequest): boolean {
  const secret = process.env.WITHDRAW_API_SECRET
  if (!secret) return true
  const header = request.headers.get("authorization")
  return header === `Bearer ${secret}`
}

/**
 * POST /api/payments/withdraw
 *
 * Transfers remaining Pi from the app wallet (PI_WALLET_PRIVATE_SEED) to
 * MY_PERSONAL_WALLET, leaving MIN_WALLET_RESERVE_PI (default 1) plus network fee.
 *
 * - Stellar public key (G...): on-chain payment via Horizon
 * - Pi user uid: A2U payout (same flow as /api/payments/payout)
 */
export async function POST(request: NextRequest) {
  if (!checkWithdrawAuth(request)) {
    return unauthorized()
  }

  const secretSeed = process.env.PI_WALLET_PRIVATE_SEED?.trim()
  const personalWallet = process.env.MY_PERSONAL_WALLET?.trim()

  if (!secretSeed) {
    return NextResponse.json(
      { error: "Server configuration error: PI_WALLET_PRIVATE_SEED not set" },
      { status: 500 }
    )
  }

  if (!personalWallet) {
    return NextResponse.json(
      { error: "Server configuration error: MY_PERSONAL_WALLET not set" },
      { status: 500 }
    )
  }

  let bodyMinReserve: number | undefined
  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      const body = await request.json()
      if (body?.minReserve != null) {
        const parsed = Number(body.minReserve)
        if (Number.isFinite(parsed) && parsed >= 0) bodyMinReserve = parsed
      }
    } catch {
      /* ignore invalid JSON */
    }
  }

  const minReservePi = bodyMinReserve ?? getMinWalletReservePi()

  try {
    const sourceKeys = keypairFromAppSeed(secretSeed)
    const sourcePublicKey = sourceKeys.publicKey()
    const balanceBefore = await loadNativeBalancePi(sourcePublicKey)

    if (isStellarPublicAddress(personalWallet)) {
      const result = await executeOnChainWithdraw({
        secretSeed,
        destinationPublicKey: personalWallet,
        minReservePi,
        memo: "Pi Adventures app wallet sweep",
      })

      return NextResponse.json({
        success: true,
        method: "on_chain",
        ...result,
      })
    }

    const PI_API_KEY = process.env.PI_API_KEY
    if (!PI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "MY_PERSONAL_WALLET is not a Stellar address; PI_API_KEY is required for A2U payout by uid",
        },
        { status: 500 }
      )
    }

    const baseFeePi = 0.00001
    const amount = balanceBefore - minReservePi - baseFeePi
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        {
          error: "Insufficient balance for withdrawal",
          balanceBefore,
          minReservePi,
        },
        { status: 400 }
      )
    }

    const roundedAmount = Math.floor(amount * 1e7) / 1e7

    const payout = await executeA2UPayout({
      apiKey: PI_API_KEY,
      userUid: personalWallet,
      amount: roundedAmount,
      memo: "Pi Adventures app wallet sweep",
      metadata: { gameId: "pi-adventures", type: "wallet_withdraw_a2u" },
    })

    if (!payout.ok) {
      return NextResponse.json(
        {
          error: payout.error,
          details: payout.details,
          paymentId: payout.paymentId,
          txid: payout.txid,
        },
        { status: payout.status }
      )
    }

    return NextResponse.json({
      success: true,
      method: "a2u",
      sourcePublicKey,
      balanceBefore,
      amountSent: roundedAmount,
      minReservePi,
      destinationUid: personalWallet,
      paymentId: payout.paymentId,
      txid: payout.txid,
      payment: payout.payment,
    })
  } catch (error) {
    console.error("[Pi Withdraw] Error:", error instanceof Error ? error.message : error)
    return NextResponse.json(
      { error: "Failed to process withdrawal", details: String(error) },
      { status: 500 }
    )
  }
}
