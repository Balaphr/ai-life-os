import { getDb } from "./db";
import { SEED_SETTINGS } from "./tools/registry";

export interface AppSettings {
  site: {
    name: string;
    tagline: string;
    description: string;
    heroHeadline: string;
    heroSubtext: string;
    supportEmail: string;
    maintenanceMode: boolean;
  };
  limits: {
    maxUploadMb: number;
    tempRetentionMinutes: number;
  };
  email: {
    from: string;
  };
}

function seedSettings(): AppSettings {
  const raw = SEED_SETTINGS as Record<string, unknown>;
  const site = (raw.site || {}) as Partial<AppSettings["site"]>;
  const limits = (raw.limits || {}) as Partial<AppSettings["limits"]>;
  const email = (raw.email || {}) as Partial<AppSettings["email"]>;
  return {
    site: {
      name: site.name || "UtilityHub",
      tagline: site.tagline || "Your Everyday Digital Toolbox.",
      description: site.description || "",
      heroHeadline: site.heroHeadline || "Everything You Need. One Simple Platform.",
      heroSubtext: site.heroSubtext || "",
      supportEmail: site.supportEmail || "support@utilityhub.local",
      maintenanceMode: Boolean(site.maintenanceMode),
    },
    limits: {
      maxUploadMb: limits.maxUploadMb || 50,
      tempRetentionMinutes: limits.tempRetentionMinutes || 60,
    },
    email: {
      from: email.from || "no-reply@utilityhub.local",
    },
  };
}

export function getSettings(): AppSettings {
  const base = seedSettings();
  try {
    const rows = getDb().prepare("SELECT setting_key, setting_value FROM system_settings").all() as {
      setting_key: string;
      setting_value: string;
    }[];
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.setting_value) as Record<string, unknown>;
        if (row.setting_key === "site") Object.assign(base.site, parsed);
        if (row.setting_key === "limits") Object.assign(base.limits, parsed);
        if (row.setting_key === "email") Object.assign(base.email, parsed);
      } catch {
        /* ignore malformed setting */
      }
    }
  } catch {
    /* fall back to seed settings */
  }
  return base;
}

export interface SettingsPatch {
  site?: Partial<AppSettings["site"]>;
  limits?: Partial<AppSettings["limits"]>;
  email?: Partial<AppSettings["email"]>;
}

export function updateSettings(patch: SettingsPatch): AppSettings {
  const db = getDb();
  const current = getSettings();
  const next: AppSettings = {
    site: { ...current.site, ...(patch.site || {}) },
    limits: { ...current.limits, ...(patch.limits || {}) },
    email: { ...current.email, ...(patch.email || {}) },
  };
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO system_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
  );
  const tx = db.transaction(() => {
    upsert.run("site", JSON.stringify(next.site), now);
    upsert.run("limits", JSON.stringify(next.limits), now);
    upsert.run("email", JSON.stringify(next.email), now);
  });
  tx();
  return next;
}

export function isMaintenanceMode(): boolean {
  return getSettings().site.maintenanceMode;
}
