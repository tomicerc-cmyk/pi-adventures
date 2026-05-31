# Pi Wallet Tool (local only)

Standalone tool to use your **existing app wallet** secret seed. Not linked from the game.

## Web UI

```bash
pnpm dev
```

Open: **http://localhost:3000/wallet-tool**

1. Paste secret seed (`S…`)
2. Click **Import wallet** → public address + balance
3. Enter recipient `G…` and amount → **Send Test-Pi**

Seed is processed in the browser only (not stored on the server).

## CLI

```bash
# Balance
node scripts/pi-wallet-tool.mjs balance --seed "S_YOUR_SEED"

# Send 1 Test-Pi
node scripts/pi-wallet-tool.mjs send --seed "S_YOUR_SEED" --to "G_RECIPIENT" --amount 1

# Or use env (avoid shell history)
set PI_WALLET_SEED=S_YOUR_SEED
node scripts/pi-wallet-tool.mjs balance
```

Default network: **testnet** (`--network mainnet` for mainnet).

## Notes

- Does not change Pi Developer Portal, game wallets, or gameplay.
- You can use the same seed as `PI_WALLET_PRIVATE_SEED` in `.env.local` if you choose.
