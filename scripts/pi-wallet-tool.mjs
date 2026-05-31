#!/usr/bin/env node
/**
 * Local Pi wallet CLI — import secret seed, check balance, send native Pi.
 * Usage:
 *   node scripts/pi-wallet-tool.mjs balance --seed S... [--network testnet|mainnet]
 *   node scripts/pi-wallet-tool.mjs send --seed S... --to G... --amount 1 [--network testnet]
 *
 * Secret stays on your machine only (paste in terminal or env PI_WALLET_SEED).
 */

import {
  Asset,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk"

const NETWORKS = {
  testnet: {
    horizonUrl: "https://api.testnet.minepi.com",
    networkPassphrase: "Pi Testnet",
  },
  mainnet: {
    horizonUrl: "https://api.mainnet.minepi.com",
    networkPassphrase: "Pi Network",
  },
}

function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("--")) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next && !next.startsWith("--")) {
        out[key] = next
        i++
      } else {
        out[key] = true
      }
    } else {
      out._.push(a)
    }
  }
  return out
}

function getNetwork(args) {
  const id = args.network || "testnet"
  const net = NETWORKS[id]
  if (!net) throw new Error(`Unknown network: ${id}`)
  return net
}

function getSeed(args) {
  const seed = (args.seed || process.env.PI_WALLET_SEED || "").trim()
  if (!seed) throw new Error("Provide --seed S... or env PI_WALLET_SEED")
  if (!seed.startsWith("S")) throw new Error("Secret seed must start with S")
  return seed
}

async function cmdBalance(args) {
  const seed = getSeed(args)
  const net = getNetwork(args)
  const keys = Keypair.fromSecret(seed)
  const server = new Horizon.Server(net.horizonUrl)
  const account = await server.loadAccount(keys.publicKey())
  const native = account.balances.find((b) => b.asset_type === "native")
  const balance = native?.asset_type === "native" ? native.balance : "0"
  console.log("Network:", args.network || "testnet")
  console.log("Public address:", keys.publicKey())
  console.log("Balance:", balance, "Pi")
}

async function cmdSend(args) {
  const seed = getSeed(args)
  const net = getNetwork(args)
  const to = (args.to || "").trim()
  const amountRaw = args.amount
  if (!to.startsWith("G")) throw new Error("Provide --to G... recipient address")
  const amountPi = parseFloat(amountRaw)
  if (!Number.isFinite(amountPi) || amountPi <= 0) throw new Error("Invalid --amount")

  const keys = Keypair.fromSecret(seed)
  const server = new Horizon.Server(net.horizonUrl)
  const account = await server.loadAccount(keys.publicKey())
  const baseFee = await server.fetchBaseFee()
  const amountStr = amountPi.toFixed(7)

  const tx = new TransactionBuilder(account, {
    fee: baseFee.toString(),
    networkPassphrase: net.networkPassphrase,
    timebounds: await server.fetchTimebounds(120),
  })
    .addOperation(
      Operation.payment({
        destination: to,
        asset: Asset.native(),
        amount: amountStr,
      })
    )
    .build()

  tx.sign(keys)
  const result = await server.submitTransaction(tx)
  const hash = result.hash || result.id
  console.log("Sent", amountStr, "Pi to", to)
  console.log("From:", keys.publicKey())
  console.log("Tx hash:", hash)
}

function printHelp() {
  console.log(`
Pi Wallet Tool (local CLI)

  node scripts/pi-wallet-tool.mjs balance --seed S...
  node scripts/pi-wallet-tool.mjs send --seed S... --to G... --amount 1

Options:
  --seed S...       Secret seed (or env PI_WALLET_SEED)
  --network testnet|mainnet   Default: testnet
  --to G...         Recipient (send only)
  --amount N        Pi amount (send only)

Web UI: run "pnpm dev" and open http://localhost:3000/wallet-tool
`)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const cmd = args._[0]
  try {
    if (cmd === "balance") await cmdBalance(args)
    else if (cmd === "send") await cmdSend(args)
    else printHelp()
  } catch (e) {
    console.error("Error:", e.message || e)
    process.exit(1)
  }
}

main()
