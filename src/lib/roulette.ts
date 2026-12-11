// ランダムブキルーレット (ツールモード)。大会の機能とは切り離した、その場で遊ぶためのもの。

import { GEAR, type Gear, type GearHow, type GearPart } from '../data/gear';
import { WEAPONS, type Weapon } from '../data/weapons';

export interface RouletteOptions {
  /** 使うカテゴリ (空ならすべて) */
  categories: string[];
  /** レプリカ (ヒーロー・オーダーなど。中身は元のブキと同じ) も入れる */
  replica: boolean;
}

/** 抽選の対象になるブキ */
export function roulettePool(opts: RouletteOptions): Weapon[] {
  return WEAPONS.filter((w) => (opts.replica || !w.replica) && (!opts.categories.length || opts.categories.includes(w.category)));
}

/**
 * n 人分のブキを抽選する。unique なら同じブキが重ならないようにする (対象が足りなければ重なりを許す)。
 * keep に入っている枠 (index → ブキ ID) はそのまま残す (1 枠だけ回し直す用)
 */
export function spin(n: number, pool: Weapon[], unique: boolean, keep: Map<number, string> = new Map(), rand: () => number = Math.random): string[] {
  if (!pool.length) return [];
  const used = new Set(keep.values());
  return Array.from({ length: n }, (_, i) => {
    const kept = keep.get(i);
    if (kept) return kept;
    const candidates = unique ? pool.filter((w) => !used.has(w.id)) : pool;
    const from = candidates.length ? candidates : pool;
    const w = from[Math.floor(rand() * from.length)];
    used.add(w.id);
    return w.id;
  });
}

// ---- ギアルーレット ----

export interface GearOptions {
  /** 入手方法 (空ならすべて) */
  hows: GearHow[];
  /** ブランド (空ならすべて) */
  brands: string[];
}

/** 部位ごとの抽選の対象 */
export function gearPools(opts: GearOptions): Record<GearPart, Gear[]> {
  const ok = (g: Gear) => (!opts.hows.length || opts.hows.includes(g.how)) && (!opts.brands.length || opts.brands.includes(g.brand));
  return {
    head: GEAR.filter((g) => g.part === 'head' && ok(g)),
    clothes: GEAR.filter((g) => g.part === 'clothes' && ok(g)),
    shoes: GEAR.filter((g) => g.part === 'shoes' && ok(g)),
  };
}

/** 1 人分のギア (アタマ・フク・クツ)。対象がない部位は空文字 */
export type GearSet = Record<GearPart, string>;

/**
 * n 人分のギアを部位ごとに抽選する。unique なら同じ部位で同じギアが重ならないようにする (足りなければ重なりを許す)。
 * keep に入っている人はそのまま残す
 */
export function spinGear(
  n: number,
  pools: Record<GearPart, Gear[]>,
  unique: boolean,
  keep: Map<number, GearSet> = new Map(),
  rand: () => number = Math.random,
): GearSet[] {
  const pick = (part: GearPart) => {
    const ids = pools[part].map((g) => g.id);
    const kept = new Map([...keep].map(([i, s]) => [i, s[part]]));
    // ブキの抽選と同じやり方で、部位ごとに選ぶ
    const used = new Set(kept.values());
    return Array.from({ length: n }, (_, i) => {
      if (kept.has(i)) return kept.get(i)!;
      if (!ids.length) return '';
      const candidates = unique ? ids.filter((id) => !used.has(id)) : ids;
      const from = candidates.length ? candidates : ids;
      const id = from[Math.floor(rand() * from.length)];
      used.add(id);
      return id;
    });
  };
  const head = pick('head');
  const clothes = pick('clothes');
  const shoes = pick('shoes');
  return Array.from({ length: n }, (_, i) => ({ head: head[i], clothes: clothes[i], shoes: shoes[i] }));
}
