import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const isAuth = await isAdminAuthenticated();
    if (!isAuth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "30d"; // "7d" | "30d" | "all"

    let since: Date | undefined;
    if (range === "7d") {
      since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "30d") {
      since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    const where = since ? { createdAt: { gte: since } } : {};

    const visits = await prisma.platformVisit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 1500,
      select: {
        id: true,
        visitorId: true,
        path: true,
        source: true,
        referrer: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        createdAt: true,
      },
    });

    const totalVisits = visits.length;
    const allVisitors = new Set<string>();
    const sourceMap = new Map<string, { visits: number; visitors: Set<string> }>();
    const pathMap = new Map<string, number>();
    const campaignMap = new Map<string, { source: string; visits: number }>();

    for (const v of visits) {
      allVisitors.add(v.visitorId);

      const src = v.source || "Direct";
      const sEntry = sourceMap.get(src) || { visits: 0, visitors: new Set<string>() };
      sEntry.visits += 1;
      sEntry.visitors.add(v.visitorId);
      sourceMap.set(src, sEntry);

      pathMap.set(v.path, (pathMap.get(v.path) || 0) + 1);

      if (v.utmCampaign) {
        const key = `${v.utmCampaign}::${src}`;
        const cEntry = campaignMap.get(key) || { source: src, visits: 0 };
        cEntry.visits += 1;
        campaignMap.set(key, cEntry);
      }
    }

    const sources = Array.from(sourceMap.entries())
      .map(([source, data]) => ({
        source,
        visits: data.visits,
        uniqueVisitors: data.visitors.size,
        pct: totalVisits > 0 ? Math.round((data.visits / totalVisits) * 100) : 0,
      }))
      .sort((a, b) => b.visits - a.visits);

    const topPaths = Array.from(pathMap.entries())
      .map(([path, count]) => ({ path, visits: count }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 6);

    const topCampaigns = Array.from(campaignMap.entries())
      .map(([key, data]) => ({
        campaign: key.split("::")[0],
        source: data.source,
        visits: data.visits,
      }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 6);

    const recentVisits = visits.slice(0, 20).map((v) => ({
      id: v.id,
      source: v.source,
      path: v.path,
      referrer: v.referrer,
      utmSource: v.utmSource,
      utmMedium: v.utmMedium,
      utmCampaign: v.utmCampaign,
      createdAt: v.createdAt.toISOString(),
    }));

    return NextResponse.json({
      success: true,
      range,
      totalVisits,
      uniqueVisitors: allVisitors.size,
      topSource: sources[0]?.source || "None yet",
      sources,
      topPaths,
      topCampaigns,
      recentVisits,
    });
  } catch (err) {
    console.error("Admin traffic fetch error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load traffic analytics" },
      { status: 500 }
    );
  }
}
