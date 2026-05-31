"use client"

import { useCallback, useState } from "react"
import {
  Asset,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk"
import {
  PI_WALLET_NETWORKS,
  type PiWalletNetworkId,
} from "@/lib/pi-wallet-tool-network"

export default function WalletToolPage() {
  const [networkId, setNetworkId] = useState<PiWalletNetworkId>("testnet")
  const [secretSeed, setSecretSeed] = useState("")
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [balance, setBalance] = useState<string | null>(null)
  const [destination, setDestination] = useState("")
  const [amount, setAmount] = useState("1")
  const [status, setStatus] = useState<string | null>(null)
  const [txHash, setTxHash] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const network = PI_WALLET_NETWORKS[networkId]

  const importWallet = useCallback(async () => {
    setError(null)
    setStatus(null)
    setTxHash(null)
    setBusy(true)
    try {
      const trimmed = secretSeed.trim()
      if (!trimmed.startsWith("S")) {
        throw new Error("Secret seed must start with S")
      }
      const keys = Keypair.fromSecret(trimmed)
      const pub = keys.publicKey()
      setPublicKey(pub)

      const server = new Horizon.Server(network.horizonUrl)
      const account = await server.loadAccount(pub)
      const native = account.balances.find((b) => b.asset_type === "native")
      setBalance(native && native.asset_type === "native" ? native.balance : "0")
      setStatus("Wallet imported")
    } catch (e) {
      setPublicKey(null)
      setBalance(null)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }, [secretSeed, network.horizonUrl])

  const refreshBalance = useCallback(async () => {
    if (!publicKey) return
    setBusy(true)
    setError(null)
    try {
      const server = new Horizon.Server(network.horizonUrl)
      const account = await server.loadAccount(publicKey)
      const native = account.balances.find((b) => b.asset_type === "native")
      setBalance(native && native.asset_type === "native" ? native.balance : "0")
      setStatus("Balance updated")
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }, [publicKey, network.horizonUrl])

  const sendPayment = useCallback(async () => {
    if (!publicKey) {
      setError("Import wallet first")
      return
    }
    setBusy(true)
    setError(null)
    setTxHash(null)
    setStatus(null)
    try {
      const trimmed = secretSeed.trim()
      const keys = Keypair.fromSecret(trimmed)
      const dest = destination.trim()
      const amountPi = parseFloat(amount)
      if (!dest.startsWith("G")) throw new Error("Destination must be a G... address")
      if (!Number.isFinite(amountPi) || amountPi <= 0) throw new Error("Invalid amount")

      const server = new Horizon.Server(network.horizonUrl)
      const account = await server.loadAccount(keys.publicKey())
      const baseFee = await server.fetchBaseFee()
      const amountStr = amountPi.toFixed(7)
      const timebounds = await server.fetchTimebounds(120)

      const tx = new TransactionBuilder(account, {
        fee: baseFee.toString(),
        networkPassphrase: network.networkPassphrase,
        timebounds,
      })
        .addOperation(
          Operation.payment({
            destination: dest,
            asset: Asset.native(),
            amount: amountStr,
          })
        )
        .build()

      tx.sign(keys)
      const result = await server.submitTransaction(tx)
      const hash =
        typeof result.hash === "string"
          ? result.hash
          : (result as { id?: string }).id ?? ""
      setTxHash(hash)
      setStatus(`Sent ${amountStr} Pi`)
      await refreshBalance()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }, [
    secretSeed,
    publicKey,
    destination,
    amount,
    network,
    refreshBalance,
  ])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 font-sans">
      <div className="max-w-md mx-auto space-y-4">
        <header>
          <h1 className="text-lg font-semibold">Pi Wallet Tool</h1>
          <p className="text-xs text-slate-400 mt-1">
            Local import only — your secret seed stays in this browser tab and is
            never sent to the game server.
          </p>
        </header>

        <label className="block text-xs text-slate-400">
          Network
          <select
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
            value={networkId}
            onChange={(e) =>
              setNetworkId(e.target.value as PiWalletNetworkId)
            }
          >
            <option value="testnet">{PI_WALLET_NETWORKS.testnet.label}</option>
            <option value="mainnet">{PI_WALLET_NETWORKS.mainnet.label}</option>
          </select>
        </label>

        <label className="block text-xs text-slate-400">
          Secret seed (S…)
          <input
            type="password"
            autoComplete="off"
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-mono"
            value={secretSeed}
            onChange={(e) => setSecretSeed(e.target.value)}
            placeholder="Paste your app wallet secret seed"
          />
        </label>

        <button
          type="button"
          disabled={busy || !secretSeed.trim()}
          onClick={importWallet}
          className="w-full rounded bg-violet-600 py-2 text-sm font-medium disabled:opacity-50"
        >
          Import wallet
        </button>

        {publicKey && (
          <div className="rounded border border-slate-700 bg-slate-900/80 p-3 space-y-2 text-sm">
            <div>
              <span className="text-xs text-slate-500">Public address</span>
              <p className="font-mono text-xs break-all">{publicKey}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Balance</span>
              <p className="font-mono">{balance ?? "—"} Pi</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={refreshBalance}
              className="text-xs text-violet-300 underline"
            >
              Refresh balance
            </button>
          </div>
        )}

        <hr className="border-slate-800" />

        <label className="block text-xs text-slate-400">
          Send to (G…)
          <input
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm font-mono"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Recipient Pi wallet address"
          />
        </label>

        <label className="block text-xs text-slate-400">
          Amount (Pi)
          <input
            type="text"
            inputMode="decimal"
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <button
          type="button"
          disabled={busy || !publicKey}
          onClick={sendPayment}
          className="w-full rounded bg-emerald-700 py-2 text-sm font-medium disabled:opacity-50"
        >
          Send Test-Pi
        </button>

        {status && <p className="text-sm text-emerald-400">{status}</p>}
        {txHash && (
          <p className="text-xs text-emerald-300 break-all">
            Tx hash: {txHash}
          </p>
        )}
        {error && <p className="text-sm text-red-400 break-all">{error}</p>}
      </div>
    </main>
  )
}
