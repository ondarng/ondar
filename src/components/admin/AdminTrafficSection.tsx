"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Globe,
  Link2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Users,
  MousePointerClick,
} from "lucide-react";

interface TrafficSourceItem {
  source: string;
  visits: number;
  uniqueVisitors: number;
  pct: number;
}

interface TrafficResponse {
  success: boolean;
  range: string;
  totalVisits: number;
  uniqueVisitors: number;
  topSource: string;
  sources: TrafficSourceItem[];
  topPaths: Array<{ path: string; visits: number }>;
  topCampaigns: Array<{ campaign: string; source: string; visits: number }>;
  recentVisits: Array<{
    id: string;
    source: string;
    path: string;
    referrer: string | null;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    createdAt: string;
  }>;
}

const PRESET_CHANNELS = [
  { label: "X (Twitter)", value: "x" },
  { label: "Instagram", value: "instagram" },
  { label: "WhatsApp", value: "whatsapp" },
  { label: "TikTok", value: "tiktok" },
  { label: "Facebook", value: "facebook" },
];

export function AdminTrafficSection() {
  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");
  const [data, setData] = useState<TrafficResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [utmSource, setUtmSource] = useState("x");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchTraffic = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/traffic?range=${range}`);
      if (!res.ok) return;
      const json: TrafficResponse = await res.json();
      if (json.success) {
        setData(json);
      }
    } catch (err) {
      console.error("Failed to load traffic:", err);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    fetchTraffic();
  }, [fetchTraffic]);

  const generatedUrl = (() => {
    const base = "https://ondar.ng/";
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set("utm_source", utmSource.trim().toLowerCase());
    if (utmCampaign.trim()) params.set("utm_campaign", utmCampaign.trim().toLowerCase().replace(/\s+/g, "_"));
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  })();

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(generatedUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <section className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#00A859]">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Visitor Acquisition &amp; Traffic Sources</h2>
            <p className="text-[11px] text-neutral-400">
              See how visitors find Ondar across social, search, direct, and campaign links
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex bg-neutral-950 border border-neutral-800 rounded-xl p-1">
            {(
              [
                { id: "7d", label: "7D" },
                { id: "30d", label: "30D" },
                { id: "all", label: "All" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  range === opt.id
                    ? "bg-[#00A859] text-white"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchTraffic}
            disabled={loading}
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800 transition-colors cursor-pointer"
            title="Refresh traffic data"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#00A859]" : ""}`} />
          </button>
        </div>
      </div>

      {/* Mini Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-400 font-semibold">
            <span>Total Visits</span>
            <MousePointerClick className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-black text-white mt-1">
            {data ? data.totalVisits.toLocaleString() : "—"}
          </div>
        </div>

        <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-400 font-semibold">
            <span>Unique Visitors</span>
            <Users className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="text-xl font-black text-white mt-1">
            {data ? data.uniqueVisitors.toLocaleString() : "—"}
          </div>
        </div>

        <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-400 font-semibold">
            <span>Top Channel</span>
            <Globe className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-base sm:text-lg font-black text-white mt-1 truncate">
            {data ? data.topSource : "—"}
          </div>
        </div>
      </div>

      {/* Breakdown + Top Paths + Link Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Source Breakdown */}
        <div className="lg:col-span-2 bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-neutral-200">Where Visitors Came From</h3>
            <span className="text-[11px] text-neutral-500">Visits (% share)</span>
          </div>

          {!data || data.sources.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              No visits recorded in this period yet. Share your link or wait for incoming traffic.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.sources.map((item) => (
                <div key={item.source} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-200">{item.source}</span>
                    <span className="text-neutral-400">
                      <strong className="text-white">{item.visits}</strong> visits ·{" "}
                      {item.uniqueVisitors} unique ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00A859] transition-all"
                      style={{ width: `${Math.max(item.pct, 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Top Landing Paths */}
          {data && data.topPaths.length > 0 && (
            <div className="pt-3 border-t border-neutral-800/80">
              <p className="text-[11px] font-bold text-neutral-400 mb-2">Top Entry Pages</p>
              <div className="flex flex-wrap gap-1.5">
                {data.topPaths.map((p) => (
                  <span
                    key={p.path}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300"
                  >
                    <span className="font-mono text-emerald-400">{p.path}</span>
                    <span className="text-neutral-500">({p.visits})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Trackable Campaign Link Builder */}
        <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#00A859]" />
            <h3 className="text-xs font-bold text-neutral-200">Trackable Link Builder</h3>
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            Social apps often hide referrers. Use these tagged links in your bios &amp; posts for 100% accurate tracking.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_CHANNELS.map((ch) => (
              <button
                key={ch.value}
                type="button"
                onClick={() => setUtmSource(ch.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  utmSource === ch.value
                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                    : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={utmCampaign}
            onChange={(e) => setUtmCampaign(e.target.value)}
            placeholder="Optional campaign (e.g. launch_post)"
            className="w-full h-9 bg-neutral-900 border border-neutral-800 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00A859]"
          />

          <div className="flex items-center gap-2">
            <code className="flex-1 truncate px-2.5 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-emerald-400">
              {generatedUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-8 px-3 rounded-lg bg-[#00A859] hover:bg-[#00964E] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Recent Visitor Log */}
      {data && data.recentVisits.length > 0 && (
        <div className="border-t border-neutral-800/80 pt-3">
          <button
            type="button"
            onClick={() => setShowRecent((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-bold text-neutral-300 hover:text-white cursor-pointer"
          >
            {showRecent ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>Recent Visitor Arrivals ({data.recentVisits.length})</span>
          </button>

          {showRecent && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-neutral-500 border-b border-neutral-800">
                    <th className="py-2 pr-3 font-semibold">Source</th>
                    <th className="py-2 pr-3 font-semibold">Page</th>
                    <th className="py-2 pr-3 font-semibold">Referrer / Campaign</th>
                    <th className="py-2 font-semibold">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60">
                  {data.recentVisits.map((v) => (
                    <tr key={v.id} className="text-neutral-300">
                      <td className="py-2 pr-3 font-semibold text-emerald-400">{v.source}</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">{v.path}</td>
                      <td className="py-2 pr-3 text-[11px] text-neutral-400 max-w-xs truncate">
                        {v.utmCampaign ? `campaign: ${v.utmCampaign}` : v.referrer || "Direct / None"}
                      </td>
                      <td className="py-2 text-[11px] text-neutral-500 whitespace-nowrap">
                        {new Date(v.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
