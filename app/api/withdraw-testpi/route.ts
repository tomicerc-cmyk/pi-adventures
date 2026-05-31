import { NextRequest, NextResponse } from "next/server"
import { executeA2UPayout } from "@/lib/pi-a2u-payout"
import { getPiNetworkConfig } from "@/lib/pi-network-config"
import {
  executeFixedOnChainPayment,
  isStellarPublicAddress,
  keypairFromAppSeed,
} from "@/lib/pi-wallet-withdraw"

export const runtime = "nodejs"

const DEFAULT_TESTPI_AMOUNT = 0.1

function checkWithdrawAuth(request: NextRequest): boolean {
  const secret = process.env.WITHDRAW_API_SECRET
  if (!secret) return true
  const header = request.headers.get("authorization")
  return header === `Bearer ${secret}`
}

function getTargetWallet(): string | null {
  return (
    process.env.MY_PERSONAL_WALLET?.trim() ||
    process.env.PI_PERSONAL_WALLET?.trim() ||
    process.env.PI_WALLET_ADDRESS?.trim() ||
    null
  )
}

/**
 * POST /api/withdraw-testpi
 *
 * Sends Test-Pi from the app wallet (PI_WALLET_PRIVATE_SEED) to your personal wallet.
 * Uses Pi testnet/mainnet Horizon + Stellar signing (official Pi server-side payment flow).
 */
export async function POST(request: NextRequest) {
  if (!checkWithdrawAuth(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const secretSeed = process.env.PI_WALLET_PRIVATE_SEED?.trim()
  const targetWallet = getTargetWallet()

  if (!secretSeed) {
    return NextResponse.json(
      { error: "Server configuration error: PI_WALLET_PRIVATE_SEED not set" },
      { status: 500 }
    )
  }

  if (!targetWallet) {
    return NextResponse.json(
      {
        error:
          "Server configuration error: set MY_PERSONAL_WALLET (or PI_PERSONAL_WALLET) to your G... address",
      },
      { status: 500 }
    )
  }

  let amount =
    parseFloat(process.env.WITHDRAW_TESTPI_AMOUNT ?? String(DEFAULT_TESTPI_AMOUNT)) ||
    DEFAULT_TESTPI_AMOUNT

  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      const body = await request.json()
      if (body?.amount != null) {
        const parsed = Number(body.amount)
        if (Number.isFinite(parsed) && parsed > 0) amount = parsed
      }
    } catch {
      /* empty body ok */
    }
  }

  const { sandbox, networkPassphrase } = getPiNetworkConfig()

  try {
    const sourcePublicKey = keypairFromAppSeed(secretSeed).publicKey()

    if (isStellarPublicAddress(targetWallet)) {
      const result = await executeFixedOnChainPayment({
        secretSeed,
        destinationPublicKey: targetWallet,
        amountPi: amount,
        memo: "Pi Adventures Test-Pi withdraw",
      })

      return NextResponse.json({
        success: true,
        method: "on_chain",
        sandbox,
        network: result.network,
        amount,
        sourcePublicKey: result.sourcePublicKey,
        destinationPublicKey: result.destinationPublicKey,
        balanceBefore: result.balanceBefore,
        amountSent: result.amountSent,
        feePi: result.feePi,
        txid: result.txid,
        message: `Sent ${result.amountSent} Test-Pi to personal wallet`,
      })
    }

    const PI_API_KEY = process.env.PI_API_KEY
    if (!PI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Target is not a G... address; PI_API_KEY required for Pi Platform A2U payout by uid",
        },
        { status: 500 }
      )
    }

    const payout = await executeA2UPayout({
      apiKey: PI_API_KEY,
      userUid: targetWallet,
      amount,
      memo: "Pi Adventures Test-Pi withdraw",
      metadata: { gameId: "pi-adventures", type: "testpi_withdraw" },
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
      sandbox,
      network: networkPassphrase,
      amount,
      sourcePublicKey,
      destinationUid: targetWallet,
      paymentId: payout.paymentId,
      txid: payout.txid,
      payment: payout.payment,
      message: `Sent ${amount} Test-Pi via Pi Platform A2U payment`,
    })
  } catch (error) {
    console.error(
      "[Withdraw Test-Pi] Error:",
      error instanceof Error ? error.message : error
    )
    return NextResponse.json(
      { error: "Failed to withdraw Test-Pi", details: String(error) },
      { status: 500 }
    )
  }
}
