import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  BadgeCheck,
  CircleDollarSign,
  Clipboard,
  ExternalLink,
  Gauge,
  Github,
  RadioTower,
  Send,
  ShieldCheck,
  Trophy,
  Wallet,
  Zap
} from "lucide-react";
import { encodeAbiParameters, keccak256, stringToBytes } from "viem";
import { DEPLOYMENT, TEAMS, XLAYER, feeFromMomentum, feeToPercent, type TeamSymbol } from "./contracts";

type Tab = "board" | "contracts" | "submission";

type WalletState = {
  account: string;
  chainId: number | null;
  status: "idle" | "connected" | "missing" | "error";
};

const xPost = `Introducing FanPulse Hook for #BuildX

A World Cup fan momentum engine built on X Layer with Uniswap v4 Hook.

Team sentiment dynamically affects on-chain pool behavior, turning football momentum into programmable DeFi logic.

@XLayerOfficial @Uniswap @flapdotsh
#BuildX`;

function App() {
  const [tab, setTab] = useState<Tab>("board");
  const [selectedTeam, setSelectedTeam] = useState<TeamSymbol>("BRA");
  const [momentum, setMomentum] = useState<Record<TeamSymbol, number>>(
    Object.fromEntries(TEAMS.map((team) => [team.symbol, team.initialMomentum])) as Record<TeamSymbol, number>
  );
  const [wallet, setWallet] = useState<WalletState>({ account: "", chainId: null, status: "idle" });
  const activeTeam = TEAMS.find((team) => team.symbol === selectedTeam)!;
  const activeMomentum = momentum[selectedTeam];
  const dynamicFee = feeFromMomentum(activeMomentum);
  const hookTeamId = useMemo(() => keccak256(stringToBytes(selectedTeam)), [selectedTeam]);
  const hookData = useMemo(
    () => encodeAbiParameters([{ type: "bytes32" }], [hookTeamId]),
    [hookTeamId]
  );

  async function connectWallet() {
    if (!window.ethereum) {
      setWallet({ account: "", chainId: null, status: "missing" });
      return;
    }

    try {
      const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
      const chain = (await window.ethereum.request({ method: "eth_chainId" })) as string;
      setWallet({ account: accounts[0] ?? "", chainId: Number.parseInt(chain, 16), status: "connected" });
    } catch {
      setWallet((current) => ({ ...current, status: "error" }));
    }
  }

  async function switchXLayer() {
    if (!window.ethereum) {
      setWallet({ account: "", chainId: null, status: "missing" });
      return;
    }

    try {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: `0x${XLAYER.id.toString(16)}`,
            chainName: XLAYER.name,
            nativeCurrency: XLAYER.currency,
            rpcUrls: [XLAYER.rpcUrl],
            blockExplorerUrls: [XLAYER.explorer]
          }
        ]
      });
      await connectWallet();
    } catch {
      setWallet((current) => ({ ...current, status: "error" }));
    }
  }

  function updateMomentum(value: number) {
    setMomentum((current) => ({ ...current, [selectedTeam]: value }));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Trophy size={22} />
          </div>
          <div>
            <p className="eyebrow">OKX Build X X Cup</p>
            <h1>FanPulse Hook</h1>
          </div>
        </div>

        <div className="wallet-actions">
          <span className={`network-pill ${wallet.chainId === XLAYER.id ? "is-live" : ""}`}>
            <RadioTower size={15} />
            {wallet.chainId ? `Chain ${wallet.chainId}` : "Not connected"}
          </span>
          <button type="button" className="icon-button" onClick={switchXLayer} aria-label="Switch to X Layer" title="Switch to X Layer">
            <Zap size={18} />
          </button>
          <button type="button" className="primary-button" onClick={connectWallet}>
            <Wallet size={17} />
            {wallet.account ? shortAddress(wallet.account) : "Connect"}
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Dashboard tabs">
        <button type="button" className={tab === "board" ? "active" : ""} onClick={() => setTab("board")}>
          <Gauge size={17} />
          Board
        </button>
        <button type="button" className={tab === "contracts" ? "active" : ""} onClick={() => setTab("contracts")}>
          <ShieldCheck size={17} />
          Contracts
        </button>
        <button type="button" className={tab === "submission" ? "active" : ""} onClick={() => setTab("submission")}>
          <Send size={17} />
          Submit
        </button>
      </nav>

      {tab === "board" && (
        <section className="dashboard-grid">
          <div className="pitch-panel">
            <div className="pitch-header">
              <div>
                <p className="eyebrow">Live Momentum</p>
                <h2>{activeTeam.name}</h2>
              </div>
              <span className="fee-badge">{feeToPercent(dynamicFee)} LP fee</span>
            </div>

            <div className="pitch-visual" aria-label="Momentum pitch">
              <div className="center-circle" />
              <div className="field-line top" />
              <div className="field-line bottom" />
              <div className="team-orbit" style={{ borderColor: activeTeam.accent }}>
                <span style={{ background: activeTeam.color, color: readableText(activeTeam.color) }}>{activeTeam.symbol}</span>
              </div>
              <div className="momentum-meter" style={{ width: `${activeMomentum}%` }} />
            </div>

            <div className="team-switcher" aria-label="Teams">
              {TEAMS.map((team) => (
                <button
                  type="button"
                  key={team.symbol}
                  className={team.symbol === selectedTeam ? "active" : ""}
                  onClick={() => setSelectedTeam(team.symbol)}
                >
                  <span style={{ background: team.color, borderColor: team.accent }} />
                  {team.symbol}
                </button>
              ))}
            </div>
          </div>

          <div className="control-panel">
            <div className="metric-row">
              <Metric icon={<Activity size={18} />} label="Momentum" value={`${activeMomentum}%`} />
              <Metric icon={<CircleDollarSign size={18} />} label="Dynamic Fee" value={feeToPercent(dynamicFee)} />
            </div>

            <label className="slider-label" htmlFor="momentum">
              Fan momentum
              <input
                id="momentum"
                type="range"
                min="0"
                max="100"
                value={activeMomentum}
                onChange={(event) => updateMomentum(Number(event.target.value))}
              />
            </label>

            <div className="code-panel">
              <div className="panel-title">
                <BadgeCheck size={18} />
                HookData
              </div>
              <code>{hookData}</code>
              <CopyButton value={hookData} />
            </div>

            <div className="event-list">
              <div className="panel-title">
                <RadioTower size={18} />
                Swap Event Preview
              </div>
              <EventLine label="teamId" value={hookTeamId} />
              <EventLine label="fee" value={`${dynamicFee} (${feeToPercent(dynamicFee)})`} />
              <EventLine label="poolFeeMode" value="LPFeeLibrary.DYNAMIC_FEE_FLAG" />
            </div>
          </div>
        </section>
      )}

      {tab === "contracts" && (
        <section className="contracts-grid">
          <AddressPanel title="PoolManager" value={DEPLOYMENT.poolManager} explorerPath={`/address/${DEPLOYMENT.poolManager}`} />
          <AddressPanel title="FanMomentumHook" value={DEPLOYMENT.hook} />
          <AddressPanel title="Pool ID" value={DEPLOYMENT.poolId} />
          <AddressPanel title="Create2Deployer" value={DEPLOYMENT.create2Deployer} />
          <div className="terminal-panel">
            <div className="panel-title">
              <Github size={18} />
              Deploy
            </div>
            <pre>npm run deploy:xlayer</pre>
            <p>After deployment, copy values from deployment.json into src/contracts.ts.</p>
          </div>
        </section>
      )}

      {tab === "submission" && (
        <section className="submission-grid">
          <div className="checklist-panel">
            <div className="panel-title">
              <ShieldCheck size={18} />
              Submission Checklist
            </div>
            {["Public GitHub repository", "X Layer contract links", "Hook contract address", "Pool ID", "60-90s demo video", "X post tagged for BuildX"].map(
              (item) => (
                <label key={item} className="checkline">
                  <input type="checkbox" />
                  <span>{item}</span>
                </label>
              )
            )}
          </div>

          <div className="post-panel">
            <div className="panel-title">
              <Send size={18} />
              X Post
            </div>
            <textarea value={xPost} readOnly />
            <CopyButton value={xPost} label="Copy post" />
          </div>
        </section>
      )}
    </main>
  );
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="metric">
      <span>{icon}</span>
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}

function EventLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="event-line">
      <span>{label}</span>
      <code>{value}</code>
    </div>
  );
}

function AddressPanel({ title, value, explorerPath }: { title: string; value: string; explorerPath?: string }) {
  const isAddress = value.startsWith("0x") && value.length === 42;
  const explorerUrl = explorerPath ? `${XLAYER.explorer}${explorerPath}` : undefined;

  return (
    <div className="address-panel">
      <div className="panel-title">
        <ShieldCheck size={18} />
        {title}
      </div>
      <code>{value}</code>
      <div className="button-row">
        <CopyButton value={value} />
        {isAddress && explorerUrl && (
          <a className="secondary-link" href={explorerUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={16} />
            Explorer
          </a>
        )}
      </div>
    </div>
  );
}

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <button type="button" className="secondary-button" onClick={copy}>
      <Clipboard size={16} />
      {copied ? "Copied" : label}
    </button>
  );
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function readableText(hex: string) {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111827" : "#ffffff";
}

export default App;
