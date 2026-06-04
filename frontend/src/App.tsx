import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "register", type: "function", stateMutability: "nonpayable", inputs: [{ name: "referrer", type: "address" }], outputs: [] },
  { name: "deposit", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "getMember", type: "function", stateMutability: "view", inputs: [{ name: "who", type: "address" }], outputs: [{ name: "referrer", type: "address" }, { name: "joinedAt", type: "uint256" }, { name: "referralCount", type: "uint256" }, { name: "totalEarned", type: "uint256" }, { name: "registered", type: "bool" }] },
  { name: "getLeaderboard", type: "function", stateMutability: "view", inputs: [{ name: "count", type: "uint256" }], outputs: [{ name: "addrs", type: "address[]" }, { name: "referrals", type: "uint256[]" }] },
  { name: "poolBalance", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "totalMembers", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "totalPaid", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "referralReward", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "joinReward", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#86efac";

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"home" | "refer" | "board" | "deposit">("home");
  const [referrerAddr, setReferrerAddr] = useState("");
  const [depositAmount, setDepositAmount] = useState("0.01");
  const [copied, setCopied] = useState(false);
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: poolBal, refetch: refetchPool } = useReadContract({ address: ADDR, abi: ABI, functionName: "poolBalance" });
  const { data: totalMembers } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalMembers" });
  const { data: totalPaid } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalPaid" });
  const { data: refReward } = useReadContract({ address: ADDR, abi: ABI, functionName: "referralReward" });
  const { data: joinRew } = useReadContract({ address: ADDR, abi: ABI, functionName: "joinReward" });
  const { data: myMember, refetch: refetchMe } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMember", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: leaderboard } = useReadContract({ address: ADDR, abi: ABI, functionName: "getLeaderboard", args: [BigInt(10)] });

  useEffect(() => { if (isSuccess) { refetchPool(); refetchMe(); setTxHash(undefined); } }, [isSuccess]);

  function doRegister() {
    const ref = referrerAddr && referrerAddr.startsWith("0x") ? referrerAddr as `0x${string}` : "0x0000000000000000000000000000000000000000" as `0x${string}`;
    writeContract({ address: ADDR, abi: ABI, functionName: "register", args: [ref] }, { onSuccess: h => setTxHash(h) });
  }

  function doDeposit() {
    writeContract({ address: ADDR, abi: ABI, functionName: "deposit", value: parseEther(depositAmount) }, { onSuccess: h => setTxHash(h) });
  }

  function copyReferral() {
    if (!address) return;
    const url = `${window.location.origin}${window.location.pathname}?ref=${address}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const member = myMember as any;
  const isRegistered = member?.[4] ?? false;
  const lbAddrs = (leaderboard as any)?.[0] ?? [];
  const lbRefs = (leaderboard as any)?.[1] ?? [];

  // Auto-fill referrer from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) setReferrerAddr(ref);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🏆 RewardRing</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{totalMembers?.toString() ?? "0"} members • {formatUSDC(totalPaid ?? BigInt(0))} USDC paid</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 20 }}>
          {[
            { label: "Pool", val: formatUSDC(poolBal ?? BigInt(0)) + " USDC" },
            { label: "Join Reward", val: formatUSDC(joinRew ?? BigInt(0)) + " USDC" },
            { label: "Ref Reward", val: formatUSDC(refReward ?? BigInt(0)) + " USDC" },
          ].map(({ label, val }) => (
            <div key={label} style={{ background: "#1e293b", borderRadius: 10, padding: "12px 8px", textAlign: "center" }}>
              <div style={{ fontSize: 11, color: "#64748b" }}>{label}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: ACCENT, marginTop: 2 }}>{val}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
          {(["home", "refer", "board", "deposit"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "7px 4px", borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#000" : "#94a3b8", fontWeight: 600, fontSize: 11, textTransform: "capitalize" }}>
              {t === "home" ? "My Stats" : t === "refer" ? "Refer" : t === "board" ? "Leaderboard" : "Fund Pool"}
            </button>
          ))}
        </div>

        {tab === "home" && (
          <div>
            {!address ? (
              <div style={{ textAlign: "center", background: "#1e293b", borderRadius: 12, padding: 32 }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🏆</div>
                <div style={{ color: "#94a3b8", marginBottom: 16 }}>Connect wallet to join RewardRing</div>
              </div>
            ) : !isRegistered ? (
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
                <div style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 16, marginBottom: 8 }}>Join RewardRing</div>
                <div style={{ color: "#64748b", fontSize: 13, marginBottom: 16 }}>Register to earn USDC rewards for each friend you refer!</div>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Referral code (optional)</div>
                  <input value={referrerAddr} onChange={e => setReferrerAddr(e.target.value)} placeholder="0x... referrer address" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <button onClick={doRegister} disabled={isPending} style={{ width: "100%", padding: 12, background: ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Joining..." : isSuccess ? "✅ Joined!" : "Join Now"}
                </button>
              </div>
            ) : (
              <div>
                <div style={{ background: "#1e293b", borderRadius: 12, padding: 18, marginBottom: 12 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>Referrals</div>
                      <div style={{ fontSize: 24, fontWeight: 700, color: ACCENT }}>{member?.[2]?.toString() ?? "0"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>Total Earned</div>
                      <div style={{ fontSize: 24, fontWeight: 700, color: "#4ade80" }}>{formatUSDC(member?.[3] ?? BigInt(0))}</div>
                    </div>
                  </div>
                  {member?.[0] !== "0x0000000000000000000000000000000000000000" && (
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>Referred by {shortAddr(member?.[0])}</div>
                  )}
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>Joined {formatDistanceToNow(Number(member?.[1] ?? 0))}</div>
                </div>
                <button onClick={copyReferral} style={{ width: "100%", padding: 12, background: copied ? "#4ade80" : ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
                  {copied ? "✅ Link Copied!" : "📋 Copy Referral Link"}
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "refer" && (
          <div>
            {!isRegistered && address ? (
              <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Register first to get your referral link</div>
            ) : !address ? (
              <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet first</div>
            ) : (
              <div style={{ background: "#1e293b", borderRadius: 12, padding: 20, textAlign: "center" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🔗</div>
                <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 16 }}>Share your referral link. Earn <span style={{ color: ACCENT, fontWeight: 700 }}>{formatUSDC(refReward ?? BigInt(0))} USDC</span> for every friend who joins!</div>
                <div style={{ background: "#0f172a", borderRadius: 8, padding: "10px 14px", marginBottom: 16, wordBreak: "break-all", fontSize: 12, color: "#94a3b8" }}>
                  {window.location.origin}?ref={address}
                </div>
                <button onClick={copyReferral} style={{ width: "100%", padding: 12, background: copied ? "#4ade80" : ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 15 }}>
                  {copied ? "✅ Copied!" : "Copy Referral Link"}
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "board" && (
          <div>
            <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 10 }}>Top referrers</div>
            {lbAddrs.map((a: string, i: number) => (
              <div key={i} style={{ background: "#1e293b", borderRadius: 8, padding: "10px 16px", marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ color: i < 3 ? ["#fcd34d", "#94a3b8", "#fb923c"][i] : "#475569", fontWeight: 700 }}>#{i + 1}</span>
                  <span style={{ color: "#94a3b8", fontSize: 13 }}>{shortAddr(a)}</span>
                </div>
                <span style={{ color: ACCENT, fontWeight: 700 }}>{lbRefs[i].toString()} refs</span>
              </div>
            ))}
          </div>
        )}

        {tab === "deposit" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 16 }}>Fund the reward pool so members can earn USDC rewards!</div>
            <div style={{ marginBottom: 16 }}>
              <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Amount (USDC)</div>
              <input value={depositAmount} onChange={e => setDepositAmount(e.target.value)} type="number" step="0.001" min="0.001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" }} />
            </div>
            {!address ? (
              <div style={{ textAlign: "center", color: "#64748b" }}>Connect wallet to deposit</div>
            ) : (
              <button onClick={doDeposit} disabled={!depositAmount || isPending} style={{ width: "100%", padding: 12, background: depositAmount ? ACCENT : "#334155", color: "#000", border: "none", borderRadius: 8, cursor: depositAmount ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                {isPending ? "Depositing..." : isSuccess ? "✅ Thanks!" : `Deposit ${depositAmount} USDC`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
