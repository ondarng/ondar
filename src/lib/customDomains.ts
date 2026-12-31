export interface DnsInstructionRecord {
  type: "A" | "CNAME" | "TXT";
  name: string;
  value: string;
  purpose: string;
}

export interface VercelDomainStatus {
  configured: boolean;
  verified: boolean;
  dnsRecords: DnsInstructionRecord[];
  error?: string;
}

const HOSTNAME_REGEX =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export function normalizeCustomDomain(raw: unknown): {
  ok: true;
  domain: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof raw !== "string") {
    return { ok: false, error: "Please enter a domain name (e.g. amarastudio.com)." };
  }

  let cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "")
    .replace(/\.+$/, "");

  if (cleaned.startsWith("www.")) {
    cleaned = cleaned.slice(4);
  }

  if (!cleaned || cleaned.length > 253 || !HOSTNAME_REGEX.test(cleaned) || IPV4_REGEX.test(cleaned)) {
    return {
      ok: false,
      error: "Enter a valid domain like amarastudio.com or shop.amarastudio.com.",
    };
  }

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "ondar.ng").toLowerCase();
  if (
    cleaned === rootDomain ||
    cleaned.endsWith(`.${rootDomain}`) ||
    cleaned === "localhost" ||
    cleaned.endsWith(".localhost") ||
    cleaned.endsWith(".vercel.app") ||
    cleaned.endsWith(".netlify.app")
  ) {
    return {
      ok: false,
      error: `Please enter your own domain, not a ${rootDomain} or platform domain.`,
    };
  }

  return { ok: true, domain: cleaned };
}

export function isApexDomain(domain: string): boolean {
  const parts = domain.split(".");
  // Treat standard 2-label domains (amarastudio.com) and common ccTLD 3-label apexes (amarastudio.com.ng, .co.uk) as apex
  if (parts.length === 2) return true;
  if (
    parts.length === 3 &&
    ["com", "org", "net", "co", "gov", "edu", "name"].includes(parts[1]) &&
    parts[2].length === 2
  ) {
    return true;
  }
  return false;
}

export function buildDefaultDnsRecords(domain: string): DnsInstructionRecord[] {
  if (isApexDomain(domain)) {
    return [
      {
        type: "A",
        name: "@",
        value: "76.76.21.21",
        purpose: "Points your root domain to Ondar",
      },
      {
        type: "CNAME",
        name: "www",
        value: "cname.vercel-dns.com",
        purpose: "Redirects www visitors to your store",
      },
    ];
  }

  const subLabel = domain.split(".")[0];
  return [
    {
      type: "CNAME",
      name: subLabel,
      value: "cname.vercel-dns.com",
      purpose: `Points ${domain} to Ondar`,
    },
  ];
}

function getVercelConfig() {
  const token = process.env.VERCEL_TOKEN?.trim();
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  const teamId = process.env.VERCEL_TEAM_ID?.trim();
  if (!token || !projectId) return null;
  return { token, projectId, teamId };
}

function vercelUrl(path: string, teamId?: string): string {
  const base = `https://api.vercel.com${path}`;
  if (!teamId) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}teamId=${encodeURIComponent(teamId)}`;
}

export async function attachDomainToVercel(domain: string): Promise<VercelDomainStatus> {
  const cfg = getVercelConfig();
  const fallbackRecords = buildDefaultDnsRecords(domain);
  if (!cfg) {
    return {
      configured: false,
      verified: false,
      dnsRecords: fallbackRecords,
    };
  }

  try {
    const res = await fetch(
      vercelUrl(`/v10/projects/${encodeURIComponent(cfg.projectId)}/domains`, cfg.teamId),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: domain }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok && data?.error?.code !== "domain_already_in_use") {
      return {
        configured: true,
        verified: false,
        dnsRecords: fallbackRecords,
        error: data?.error?.message || "Could not attach domain on hosting provider.",
      };
    }

    // Also attach www.<apex> automatically so www traffic works seamlessly
    if (isApexDomain(domain)) {
      await fetch(
        vercelUrl(`/v10/projects/${encodeURIComponent(cfg.projectId)}/domains`, cfg.teamId),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: `www.${domain}`,
            redirect: domain,
            redirectStatusCode: 308,
          }),
        }
      ).catch(() => {});
    }

    return verifyDomainOnVercel(domain);
  } catch {
    return {
      configured: true,
      verified: false,
      dnsRecords: fallbackRecords,
      error: "Could not reach Vercel Domains API.",
    };
  }
}

export async function verifyDomainOnVercel(domain: string): Promise<VercelDomainStatus> {
  const cfg = getVercelConfig();
  const fallbackRecords = buildDefaultDnsRecords(domain);
  if (!cfg) {
    return {
      configured: false,
      verified: false,
      dnsRecords: fallbackRecords,
    };
  }

  try {
    const [verifyRes, configRes] = await Promise.all([
      fetch(
        vercelUrl(
          `/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(domain)}/verify`,
          cfg.teamId
        ),
        {
          method: "POST",
          headers: { Authorization: `Bearer ${cfg.token}` },
        }
      ),
      fetch(vercelUrl(`/v6/domains/${encodeURIComponent(domain)}/config`, cfg.teamId), {
        headers: { Authorization: `Bearer ${cfg.token}` },
      }),
    ]);

    const verifyData = await verifyRes.json().catch(() => ({}));
    const configData = await configRes.json().catch(() => ({}));

    const records: DnsInstructionRecord[] = [...fallbackRecords];
    if (Array.isArray(verifyData?.verification)) {
      for (const v of verifyData.verification) {
        if (v?.type === "TXT" && v?.domain && v?.value) {
          records.push({
            type: "TXT",
            name: String(v.domain),
            value: String(v.value),
            purpose: "Domain ownership verification",
          });
        }
      }
    }

    const domainVerified = Boolean(verifyData?.verified);
    const misconfigured = Boolean(configData?.misconfigured);

    return {
      configured: true,
      verified: domainVerified && !misconfigured,
      dnsRecords: records,
    };
  } catch {
    return {
      configured: true,
      verified: false,
      dnsRecords: fallbackRecords,
      error: "Could not verify DNS status right now.",
    };
  }
}

export async function removeDomainFromVercel(domain: string): Promise<void> {
  const cfg = getVercelConfig();
  if (!cfg) return;

  const targets = isApexDomain(domain) ? [domain, `www.${domain}`] : [domain];
  await Promise.all(
    targets.map((target) =>
      fetch(
        vercelUrl(
          `/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(target)}`,
          cfg.teamId
        ),
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${cfg.token}` },
        }
      ).catch(() => {})
    )
  );
}
