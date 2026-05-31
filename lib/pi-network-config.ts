/** Pi blockchain / Horizon settings (server-side). */
export function getPiNetworkConfig() {
  const sandbox =
    process.env.PI_SANDBOX === "true" ||
    process.env.NEXT_PUBLIC_PI_SANDBOX === "true" ||
    (process.env.PI_SANDBOX !== "false" &&
      process.env.NEXT_PUBLIC_PI_SANDBOX !== "false")

  const horizonUrl =
    process.env.PI_HORIZON_URL ??
    (sandbox ? "https://api.testnet.minepi.com" : "https://api.mainnet.minepi.com")

  const networkPassphrase =
    process.env.PI_NETWORK_PASSPHRASE ?? (sandbox ? "Pi Testnet" : "Pi Network")

  return { sandbox, horizonUrl, networkPassphrase }
}

export function getMinWalletReservePi(): number {
  const parsed = parseFloat(process.env.MIN_WALLET_RESERVE_PI ?? "1")
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1
}
