import { describe, expect, it } from 'vitest';
import { getGear } from '../data/gear';
import { getWeapon } from '../data/weapons';
import { gearPools, roulettePool, spin, spinGear } from './roulette';

describe('ブキルーレット', () => {
  it('カテゴリとレプリカの有無で対象を絞る', () => {
    const chargers = roulettePool({ categories: ['Charger'], replica: false });
    expect(chargers.length).toBeGreaterThan(0);
    expect(chargers.every((w) => w.category === 'Charger' && !w.replica)).toBe(true);
    expect(roulettePool({ categories: [], replica: true }).some((w) => w.replica)).toBe(true);
  });

  it('重複なしなら同じブキが重ならない (対象が足りないときは重なりを許す)', () => {
    const pool = roulettePool({ categories: [], replica: false });
    for (let k = 0; k < 20; k++) {
      const r = spin(10, pool, true);
      expect(new Set(r).size).toBe(10);
    }
    const two = pool.slice(0, 2);
    expect(spin(4, two, true)).toHaveLength(4);
  });

  it('残す枠はそのままにして、ほかの枠だけ回し直す', () => {
    const pool = roulettePool({ categories: [], replica: false });
    const r = spin(4, pool, true, new Map([[1, 'Shooter_Short_00']]));
    expect(r[1]).toBe('Shooter_Short_00');
    expect(r.filter((id) => id === 'Shooter_Short_00')).toHaveLength(1);
    expect(r.every((id) => !!getWeapon(id))).toBe(true);
  });
});

describe('ギアルーレット', () => {
  it('入手方法・ブランドで部位ごとの対象を絞る', () => {
    const all = gearPools({ hows: [], brands: [] });
    expect(all.head.length).toBeGreaterThan(200);
    expect(all.head.every((g) => g.part === 'head')).toBe(true);
    const shop = gearPools({ hows: ['Shop'], brands: [] });
    for (const part of ['head', 'clothes', 'shoes'] as const) {
      expect(shop[part].length).toBeGreaterThan(0);
      expect(shop[part].every((g) => g.how === 'Shop' && g.part === part)).toBe(true);
    }
    const both = gearPools({ hows: ['Shop', 'Catalog'], brands: ['バトロイカ'] });
    expect(both.head.length).toBeGreaterThan(0);
    expect([...both.head, ...both.clothes, ...both.shoes].every((g) => g.brand === 'バトロイカ' && g.how !== 'Other')).toBe(true);
  });

  it('10 人分を部位ごとに重複なしで選び、残す人はそのまま', () => {
    const pools = gearPools({ hows: [], brands: [] });
    const r = spinGear(10, pools, true);
    expect(r).toHaveLength(10);
    for (const part of ['head', 'clothes', 'shoes'] as const) {
      expect(new Set(r.map((s) => s[part])).size).toBe(10);
      expect(r.every((s) => getGear(s[part])?.part === part)).toBe(true);
    }
    const keep = new Map([[3, r[3]]]);
    expect(spinGear(10, pools, true, keep)[3]).toEqual(r[3]);
  });

  it('対象が人数より少なければ重なりを許し、対象がない部位は空', () => {
    const pools = gearPools({ hows: ['Uroko'], brands: [] });
    expect(pools.shoes.length).toBeLessThan(10);
    expect(spinGear(10, pools, true).every((s) => !!s.shoes)).toBe(true);
    const none = { ...pools, head: [] };
    expect(spinGear(2, none, true).map((s) => s.head)).toEqual(['', '']);
  });
});
