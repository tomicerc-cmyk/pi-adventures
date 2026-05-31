/** Pi Horizon endpoints — shared by wallet tool page and CLI (not used by the game). */
export const PI_WALLET_NETWORKS = {
  testnet: {
    label: "Pi Testnet",
    horizonUrl: "https://api.testnet.minepi.com",
    networkPassphrase: "Pi Testnet",
  },
  mainnet: {
    label: "Pi Mainnet",
    horizonUrl: "https://api.mainnet.minepi.com",
    networkPassphrase: "Pi Network",
  },
} as const

export type PiWalletNetworkId = keyof typeof PI_WALLET_NETWORKS
