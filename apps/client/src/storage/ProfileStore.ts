const STORAGE_KEY = "echoes_of_the_deep_profile_v1";

export interface LocalProfile {
  playerName: string;
  buildings: Record<string, number>;
  bestWave: number;
  totalRuns: number;
  muted: boolean;
  bgmVolume: number;
  sfxVolume: number;
  lastServerHost: string;
}

const DEFAULT_PROFILE: LocalProfile = {
  playerName: "深渊旅人",
  buildings: {
    building_hearthfire: 1,
  },
  bestWave: 1,
  totalRuns: 0,
  muted: false,
  bgmVolume: 0.45,
  sfxVolume: 0.65,
  lastServerHost: "",
};

class ProfileStoreImpl {
  private cached: LocalProfile = this.load();

  private load(): LocalProfile {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROFILE, buildings: { ...DEFAULT_PROFILE.buildings } };
      const parsed = JSON.parse(raw) as Partial<LocalProfile>;
      const cleanBuildings: Record<string, number> = { ...DEFAULT_PROFILE.buildings };
      for (const [k, v] of Object.entries(parsed.buildings ?? {})) {
        if (k.startsWith("building_") && typeof v === "number" && Number.isFinite(v) && v >= 0) {
          cleanBuildings[k] = Math.floor(v);
        }
      }
      return {
        ...DEFAULT_PROFILE,
        ...parsed,
        buildings: cleanBuildings,
      };
    } catch {
      return { ...DEFAULT_PROFILE, buildings: { ...DEFAULT_PROFILE.buildings } };
    }
  }

  get(): LocalProfile {
    return this.cached;
  }

  save(patch: Partial<LocalProfile>): LocalProfile {
    this.cached = {
      ...this.cached,
      ...patch,
      buildings: patch.buildings ? { ...patch.buildings } : { ...this.cached.buildings },
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.cached));
    } catch {
      // ignore storage quota failures
    }
    return this.cached;
  }

  mergeServerBuildings(buildingLevels: { forEach: (cb: (lvl: number, key: string) => void) => void } | Record<string, number>): void {
    const next = { ...this.cached.buildings };
    const record = (id: string, lvl: unknown) => {
      if (typeof id === "string" && id.startsWith("building_") && typeof lvl === "number" && Number.isFinite(lvl) && lvl >= 0) {
        next[id] = Math.max(next[id] ?? 0, Math.floor(lvl));
      }
    };
    if (typeof (buildingLevels as { forEach?: unknown }).forEach === "function") {
      (buildingLevels as { forEach: (cb: (lvl: number, key: string) => void) => void }).forEach((lvl, id) => record(id, lvl));
    } else {
      for (const [id, lvl] of Object.entries(buildingLevels as Record<string, unknown>)) {
        record(id, lvl);
      }
    }
    this.save({ buildings: next });
  }

  recordRunEnd(waveReached: number): void {
    this.save({
      bestWave: Math.max(this.cached.bestWave, waveReached),
      totalRuns: this.cached.totalRuns + 1,
    });
  }
}

export const ProfileStore = new ProfileStoreImpl();
