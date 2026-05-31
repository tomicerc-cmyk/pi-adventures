import {
  Asset,
  Keypair,
  Operation,
  TransactionBuilder,
  Horizon,
} from "@stellar/stellar-sdk"
import { getMinWalletReservePi, getPiNetworkConfig } from "@/lib/pi-network-config"

const STROOPS_PER_PI = 10_000_000

export function keypairFromAppSeed(secretSeed: string): Keypair {
  return Keypair.fromSecret(secretSeed.trim())
}

export function isStellarPublicAddress(value: string): boolean {
  try {
    Keypair.fromPublicKey(value.trim())
    return true
  } catch {
    return false
  }
}

export async function loadNativeBalancePi(publicKey: string): Promise<number> {
  const { horizonUrl } = getPiNetworkConfig()
  const server = new Horizon.Server(horizonUrl)
  const account = await server.loadAccount(publicKey)
  const native = account.balances.find((b) => b.asset_type === "native")
  if (!native || native.asset_type !== "native") return 0
  return parseFloat(native.balance)
}

export type OnChainWithdrawParams = {
  secretSeed: string
  destinationPublicKey: string
  minReservePi?: number
  memo?: string
}

export type OnChainWithdrawResult = {
  sourcePublicKey: string
  destinationPublicKey: string
  balanceBefore: number
  amountSent: string
  minReservePi: number
  feePi: number
  txid: string
}

/**
 * Sends (balance - minReserve - network fee) native Pi from the app wallet to a Stellar address.
 */
export async function executeOnChainWithdraw(
  params: OnChainWithdrawParams
): Promise<OnChainWithdrawResult> {
  const { horizonUrl, networkPassphrase } = getPiNetworkConfig()
  const server = new Horizon.Server(horizonUrl)
  const sourceKeys = keypairFromAppSeed(params.secretSeed)
  const destination = params.destinationPublicKey.trim()
  const minReservePi = params.minReservePi ?? getMinWalletReservePi()

  if (!isStellarPublicAddress(destination)) {
    throw new Error("Invalid destination Stellar public key")
  }
  if (destination === sourceKeys.publicKey()) {
    throw new Error("Destination must differ from app wallet public key")
  }

  const account = await server.loadAccount(sourceKeys.publicKey())
  const balanceBefore = await loadNativeBalancePi(sourceKeys.publicKey())

  const baseFee = await server.fetchBaseFee()
  const feeStroops = Number(baseFee)
  const feePi = feeStroops / STROOPS_PER_PI

  const amountPi = balanceBefore - minReservePi - feePi
  if (!Number.isFinite(amountPi) || amountPi <= 0) {
    throw new Error(
      `Insufficient balance for withdrawal. Available after reserve: ${Math.max(0, balanceBefore - minReservePi - feePi).toFixed(7)} Pi`
    )
  }

  const amountStr = amountPi.toFixed(7)

  const timebounds = await server.fetchTimebounds(120)
  const transaction = new TransactionBuilder(account, {
    fee: baseFee.toString(),
    networkPassphrase,
    timebounds,
  })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount: amountStr,
      })
    )
    .build()

  transaction.sign(sourceKeys)

  const submitResult = await server.submitTransaction(transaction)
  const txid =
    typeof submitResult.hash === "string"
      ? submitResult.hash
      : (submitResult as { id?: string }).id ?? ""

  if (!txid) {
    throw new Error("Transaction submitted but no txid returned")
  }

  return {
    sourcePublicKey: sourceKeys.publicKey(),
    destinationPublicKey: destination,
    balanceBefore,
    amountSent: amountStr,
    minReservePi,
    feePi,
    txid,
  }
}

export type FixedOnChainPaymentParams = {
  secretSeed: string
  destinationPublicKey: string
  amountPi: number
  memo?: string
}

export type FixedOnChainPaymentResult = {
  sourcePublicKey: string
  destinationPublicKey: string
  balanceBefore: number
  amountSent: string
  feePi: number
  txid: string
  network: string
}

/**
 * Sends a fixed native Pi amount from the app wallet (signed with PI_WALLET_PRIVATE_SEED).
 * Matches Pi's server-side Stellar payment flow used alongside the Pi SDK.
 */
export async function executeFixedOnChainPayment(
  params: FixedOnChainPaymentParams
): Promise<FixedOnChainPaymentResult> {
  const { horizonUrl, networkPassphrase } = getPiNetworkConfig()
  const server = new Horizon.Server(horizonUrl)
  const sourceKeys = keypairFromAppSeed(params.secretSeed)
  const destination = params.destinationPublicKey.trim()
  const amountPi = params.amountPi

  if (!isStellarPublicAddress(destination)) {
    throw new Error("Invalid destination Stellar public key")
  }
  if (destination === sourceKeys.publicKey()) {
    throw new Error("Destination must differ from app wallet public key")
  }
  if (!Number.isFinite(amountPi) || amountPi <= 0) {
    throw new Error("Invalid payment amount")
  }

  const balanceBefore = await loadNativeBalancePi(sourceKeys.publicKey())
  const account = await server.loadAccount(sourceKeys.publicKey())
  const baseFee = await server.fetchBaseFee()
  const feePi = Number(baseFee) / STROOPS_PER_PI

  if (balanceBefore < amountPi + feePi) {
    throw new Error(
      `Insufficient balance. Have ${balanceBefore.toFixed(7)} Pi, need ${(amountPi + feePi).toFixed(7)} Pi (amount + fee)`
    )
  }

  const amountStr = amountPi.toFixed(7)
  const timebounds = await server.fetchTimebounds(120)
  const transaction = new TransactionBuilder(account, {
    fee: baseFee.toString(),
    networkPassphrase,
    timebounds,
  })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount: amountStr,
      })
    )
    .build()

  transaction.sign(sourceKeys)

  const submitResult = await server.submitTransaction(transaction)
  const txid =
    typeof submitResult.hash === "string"
      ? submitResult.hash
      : (submitResult as { id?: string }).id ?? ""

  if (!txid) {
    throw new Error("Transaction submitted but no txid returned")
  }

  return {
    sourcePublicKey: sourceKeys.publicKey(),
    destinationPublicKey: destination,
    balanceBefore,
    amountSent: amountStr,
    feePi,
    txid,
    network: networkPassphrase,
  }
}
