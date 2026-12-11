// ギア (アタマ・フク・クツ) の一覧。scripts/fetch-weapons.mjs が src/data/gear.json を生成する。
// 入手できないもの (サーモンランの作業着・ヒーローモード専用など) は含まない。ギアパワーは扱わない
import raw from './gear.json';

export type GearPart = 'head' | 'clothes' | 'shoes';
/** 入手方法 (ゲームデータの HowToGet) */
export type GearHow = 'Shop' | 'Catalog' | 'Uroko' | 'Other';

export interface Gear {
  /** "Hed_AMB000" の形 (アイコンのファイル名と同じ) */
  id: string;
  part: GearPart;
  name: string;
  how: GearHow;
  brand: string;
}

export const GEAR: Gear[] = raw as Gear[];

export const GEAR_PARTS: { value: GearPart; label: string }[] = [
  { value: 'head', label: 'アタマ' },
  { value: 'clothes', label: 'フク' },
  { value: 'shoes', label: 'クツ' },
];

export const GEAR_HOWS: { value: GearHow; label: string }[] = [
  { value: 'Shop', label: 'ショップ' },
  { value: 'Catalog', label: 'カタログ' },
  { value: 'Uroko', label: 'ウロコ交換' },
  { value: 'Other', label: 'その他（amiibo など）' },
];

/** ブランド (ギアの多い順) */
export const GEAR_BRANDS: string[] = (() => {
  const n = new Map<string, number>();
  for (const g of GEAR) n.set(g.brand, (n.get(g.brand) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja')).map(([b]) => b);
})();

const byId = new Map(GEAR.map((g) => [g.id, g]));

export function getGear(id: string): Gear | undefined {
  return byId.get(id);
}

export function gearIconUrl(id: string): string {
  return `${import.meta.env.BASE_URL}gear/${id}.png`;
}
