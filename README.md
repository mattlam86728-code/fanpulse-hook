# FanPulse Hook

FanPulse Hook is a World Cup themed Uniswap v4 Hook for OKX Build X X Cup. It maps team fan momentum to a dynamic LP fee override on X Layer, so swaps can react to live match sentiment.

## Why It Exists

Football markets do not move only on price. They move on goals, cards, rivalry, and fan attention. FanPulse Hook turns that momentum into programmable DeFi behavior:

- A team gets a momentum score from 0 to 100.
- The Hook maps that score to a dynamic LP fee between `0.05%` and `1.00%`.
- v4 calls `beforeSwap` and receives a per-swap fee override.
- v4 calls `afterSwap` and the Hook emits a `FanSwapTracked` event for the selected team.

## X Layer + Uniswap v4

The deployment script targets X Layer mainnet by default because Uniswap lists v4 core and periphery deployments for X Layer `chainId 196`.

- X Layer PoolManager: `0x360e68faccca8ca495c1b759fd9eee466db9fb32`
- FanMomentumHook: `0x2E8E1d12B4bF39126AE58aFC93f9bEd63c2980C0`
- Pool ID: `0x8eae8862e23cc10357fa3258e9e6ad4d8a935a0dccc441693cf342171dd39852`
- BRA token: `0x6556f1753812C03C2356De961aDEc1fEDBB6C92a`
- ARG token: `0x64198D8E039B8b1418Dd34d843C2e1759d31cF0B`
- Dynamic fee pool mode: `LPFeeLibrary.DYNAMIC_FEE_FLAG`
- Hook flags: `beforeSwap + afterSwap`

Sources:

- [OKX Build X X Cup](https://web3.okx.com/zh-hans/xlayer/build-x-hackathon/xcup)
- [Uniswap v4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)
- [Uniswap v4 hooks guide](https://developers.uniswap.org/docs/protocols/v4/guides/hooks/your-first-hook)

## Contracts

| Contract | Purpose |
| --- | --- |
| `FanMomentumHook.sol` | v4 Hook that returns a dynamic LP fee override and logs fan swap events |
| `Create2Deployer.sol` | deterministic deployer used to mine a valid Hook address with v4 flag bits |
| `MockFanToken.sol` | demo fan tokens used to initialize a World Cup themed v4 pool |

## Local Setup

```bash
npm install
npm run compile
npm run build
```

Start the frontend:

```bash
npm run dev
```

## Deploy To X Layer

1. Copy `.env.example` to `.env`.
2. Fill `PRIVATE_KEY` with a hackathon wallet key.
3. Fund the wallet with enough X Layer gas.
4. Run:

```bash
npm run deploy:xlayer
```

The script will:

1. Use the official X Layer PoolManager on chain `196`, or deploy `LocalPoolManager` on other networks.
2. Deploy `Create2Deployer`.
3. Mine a `FanMomentumHook` CREATE2 salt whose address has the correct v4 Hook flags.
4. Deploy the Hook.
5. Deploy `BRA` and `ARG` mock fan tokens.
6. Initialize a dynamic-fee v4 pool.
7. Write `deployment.json`.

Current X Layer deployment:

| Item | Value |
| --- | --- |
| Deployer | `0xA49Ab7701d45a4c0383f31FDD03B00E87d5759a8` |
| Create2Deployer | `0x6B86F2FFe95103c3A1B993F82F33769a1d33A526` |
| FanMomentumHook | `0x2E8E1d12B4bF39126AE58aFC93f9bEd63c2980C0` |
| BRA token | `0x6556f1753812C03C2356De961aDEc1fEDBB6C92a` |
| ARG token | `0x64198D8E039B8b1418Dd34d843C2e1759d31cF0B` |
| Pool ID | `0x8eae8862e23cc10357fa3258e9e6ad4d8a935a0dccc441693cf342171dd39852` |
| Hook tx | `0x6f27cc85250d8f80f5c8a57557611e2fc0060b45857acc20dcaff716a0b619fa` |
| Pool init tx | `0xb014b9e2329f85d123aca13d74a3586a0f24d130cc5fccfc39976a7281edce39` |

## Demo Flow

1. Open the dashboard.
2. Connect wallet and switch to X Layer.
3. Select a team.
4. Move the fan momentum slider.
5. Copy the encoded `hookData`.
6. Show the Hook contract, PoolManager, pool ID, and deployment transactions.

## Submission Assets

Use `SUBMISSION.md` for the X post, demo video script, and form checklist.
