export const XLAYER = {
  id: 196,
  name: "X Layer",
  rpcUrl: "https://rpc.xlayer.tech",
  explorer: "https://www.oklink.com/x-layer",
  currency: {
    name: "OKB",
    symbol: "OKB",
    decimals: 18
  }
};

export const DEPLOYMENT = {
  poolManager: "0x360e68faccca8ca495c1b759fd9eee466db9fb32",
  hook: "0x2E8E1d12B4bF39126AE58aFC93f9bEd63c2980C0",
  poolId: "0x8eae8862e23cc10357fa3258e9e6ad4d8a935a0dccc441693cf342171dd39852",
  create2Deployer: "0x6B86F2FFe95103c3A1B993F82F33769a1d33A526",
  tokens: {
    BRA: "0x6556f1753812C03C2356De961aDEc1fEDBB6C92a",
    ARG: "0x64198D8E039B8b1418Dd34d843C2e1759d31cF0B"
  }
};

export type TeamSymbol = "BRA" | "ARG" | "FRA" | "ENG" | "ESP";

export const TEAMS: Array<{
  symbol: TeamSymbol;
  name: string;
  color: string;
  accent: string;
  initialMomentum: number;
}> = [
  { symbol: "BRA", name: "Brazil", color: "#1f9d55", accent: "#ffd43b", initialMomentum: 62 },
  { symbol: "ARG", name: "Argentina", color: "#4dabf7", accent: "#f8f9fa", initialMomentum: 57 },
  { symbol: "FRA", name: "France", color: "#364fc7", accent: "#fa5252", initialMomentum: 54 },
  { symbol: "ENG", name: "England", color: "#f8f9fa", accent: "#e03131", initialMomentum: 49 },
  { symbol: "ESP", name: "Spain", color: "#f03e3e", accent: "#fab005", initialMomentum: 51 }
];

export function feeFromMomentum(momentum: number) {
  const minFee = 500;
  const maxFee = 10_000;
  return Math.round(minFee + ((maxFee - minFee) * momentum) / 100);
}

export function feeToPercent(fee: number) {
  return `${(fee / 10_000).toFixed(2)}%`;
}
