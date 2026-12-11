import { useEffect, useMemo, useRef, useState } from 'react';
import { CopyButton, FilterChip, Icon, IconButton, Switch, WeaponIcon } from '../components/ui';
import { GEAR_BRANDS, GEAR_HOWS, GEAR_PARTS, gearIconUrl, getGear, type GearHow, type GearPart } from '../data/gear';
import { CATEGORIES, getWeapon, weaponKit, weaponName } from '../data/weapons';
import { gearPools, roulettePool, spin, spinGear, type GearSet } from '../lib/roulette';

const KEY = 'by-splatoon:roulette';
/** 人数の上限 (観戦を含めて最大 10 人で遊ぶ) */
const MAX_PLAYERS = 10;

interface Saved {
  count: number;
  names: string[];
  categories: string[];
  replica: boolean;
  unique: boolean;
  /** ギア (アタマ・フク・クツ) も抽選する */
  gear: boolean;
  gearHows: GearHow[];
  gearBrands: string[];
}

function load(): Saved {
  const fallback: Saved = { count: 4, names: [], categories: [], replica: false, unique: true, gear: false, gearHows: [], gearBrands: [] };
  try {
    const s: Saved = { ...fallback, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    return {
      ...s,
      count: Math.min(MAX_PLAYERS, Math.max(1, Math.round(Number(s.count)) || fallback.count)),
      gearHows: Array.isArray(s.gearHows) ? s.gearHows : [],
      gearBrands: Array.isArray(s.gearBrands) ? s.gearBrands : [],
    };
  } catch {
    return fallback;
  }
}

const SPIN_MS = 1600;

interface Rolling {
  weapons: string[];
  gear: GearSet[];
}

const randomOf = <T,>(xs: T[]): T | undefined => xs[Math.floor(Math.random() * xs.length)];
const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** ランダムブキルーレット (ツールモード)。人数分のブキ (とギア) を抽選する。設定はこの端末に覚える */
export function RoulettePage() {
  const [s, setS] = useState<Saved>(load);
  const [result, setResult] = useState<string[]>([]);
  const [gearResult, setGearResult] = useState<GearSet[]>([]);
  // 回している最中の見た目 (枠ごとに次々と切り替える)
  const [rolling, setRolling] = useState<Rolling | null>(null);
  const timer = useRef(0);
  const pool = useMemo(() => roulettePool(s), [s]);
  const pools = useMemo(() => gearPools({ hows: s.gearHows, brands: s.gearBrands }), [s.gearHows, s.gearBrands]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* 覚えられなくても使える */
    }
  }, [s]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const set = (patch: Partial<Saved>) => setS((x) => ({ ...x, ...patch }));
  const label = (i: number) => s.names[i]?.trim() || `${i + 1}P`;

  /**
   * only を渡すとその人だけ回し直す。gearOnly ならブキはそのままでギアだけ回し直す
   */
  const run = (only?: number, gearOnly = false) => {
    if (rolling || (!gearOnly && !pool.length)) return;
    const keepW = new Map<number, string>();
    const keepG = new Map<number, GearSet>();
    if (only !== undefined) {
      result.forEach((id, i) => (i !== only || gearOnly) && keepW.set(i, id));
      gearResult.forEach((g, i) => i !== only && keepG.set(i, g));
    }
    const weapons = gearOnly ? result : spin(s.count, pool, s.unique, keepW);
    const gear = s.gear ? spinGear(s.count, pools, s.unique, keepG) : gearResult;
    const start = performance.now();
    const tick = () => {
      const t = performance.now() - start;
      if (t >= SPIN_MS) {
        setRolling(null);
        setResult(weapons);
        setGearResult(gear);
        return;
      }
      setRolling({
        weapons: weapons.map((id, i) => (keepW.has(i) || gearOnly ? id : (randomOf(pool)?.id ?? id))),
        gear: s.gear
          ? gear.map((g, i) =>
              keepG.has(i)
                ? g
                : { head: randomOf(pools.head)?.id ?? '', clothes: randomOf(pools.clothes)?.id ?? '', shoes: randomOf(pools.shoes)?.id ?? '' },
            )
          : gear,
      });
      // だんだん遅くする
      timer.current = window.setTimeout(tick, 40 + (t / SPIN_MS) ** 2 * 220);
    };
    tick();
  };

  const shown = rolling?.weapons ?? result;
  const shownGear = rolling?.gear ?? gearResult;
  const gearName = (id: string | undefined) => (id ? (getGear(id)?.name ?? id) : '対象なし');
  const text = result.length
    ? [
        s.gear ? '🎲 ブキ・ギアルーレット' : '🎲 ブキルーレット',
        ...result.map((id, i) => {
          const g = gearResult[i];
          const line = `${label(i)}：${weaponName(id)}`;
          return s.gear && g ? `${line}\n　アタマ：${gearName(g.head)}／フク：${gearName(g.clothes)}／クツ：${gearName(g.shoes)}` : line;
        }),
      ].join('\n')
    : '';
  const emptyParts = GEAR_PARTS.filter((p) => !pools[p.value].length);

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="headline">ブキルーレット</h1>
      </div>

      <div className="roulette-layout">
        <section className="card roulette-settings">
          <h2 className="card-title">設定</h2>
          <label className="field">
            <span className="field-label">人数</span>
            <select className="input" value={s.count} onChange={(e) => set({ count: Number(e.target.value) })}>
              {Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} 人
                </option>
              ))}
            </select>
          </label>
          <span className="label">名前（任意）</span>
          <div className="roulette-names">
            {Array.from({ length: s.count }, (_, i) => (
              <input
                key={i}
                className="input"
                placeholder={`${i + 1}P`}
                maxLength={20}
                value={s.names[i] ?? ''}
                onChange={(e) => {
                  const names = [...s.names];
                  names[i] = e.target.value;
                  set({ names });
                }}
              />
            ))}
          </div>
          <span className="label">カテゴリ（選ばなければすべて）</span>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <FilterChip key={c.id} label={c.name} color={c.color} selected={s.categories.includes(c.id)} onClick={() => set({ categories: toggle(s.categories, c.id) })} />
            ))}
          </div>
          <Switch label="同じブキ・ギアを重ねない" checked={s.unique} onChange={(v) => set({ unique: v })} />
          <Switch label="レプリカ（ヒーロー・オーダーなど）も入れる" checked={s.replica} onChange={(v) => set({ replica: v })} />
          <p className="muted body-s">
            対象 {pool.length} 種{s.unique && pool.length > 0 && pool.length < s.count && `（${s.count} 人より少ないので、一部のブキは重なります）`}
          </p>

          <div className="roulette-gear-settings">
            <Switch label="ギアも抽選する（アタマ・フク・クツ）" checked={s.gear} onChange={(v) => set({ gear: v })} />
            {s.gear && (
              <>
                <span className="label">入手方法（選ばなければすべて）</span>
                <div className="chips">
                  {GEAR_HOWS.map((h) => (
                    <FilterChip key={h.value} label={h.label} selected={s.gearHows.includes(h.value)} onClick={() => set({ gearHows: toggle(s.gearHows, h.value) })} />
                  ))}
                </div>
                <details className="roulette-brands" open={s.gearBrands.length > 0}>
                  <summary className="label">
                    ブランド（選ばなければすべて）{s.gearBrands.length > 0 && `：${s.gearBrands.length} 件選択中`}
                  </summary>
                  <div className="chips">
                    {GEAR_BRANDS.map((b) => (
                      <FilterChip key={b} label={b} selected={s.gearBrands.includes(b)} onClick={() => set({ gearBrands: toggle(s.gearBrands, b) })} />
                    ))}
                  </div>
                </details>
                <p className="muted body-s">
                  対象 {GEAR_PARTS.map((p) => `${p.label} ${pools[p.value].length}`).join(' / ')} 種
                  {emptyParts.length > 0 && `（${emptyParts.map((p) => p.label).join('・')}は対象がありません）`}
                </p>
              </>
            )}
          </div>
        </section>

        <section className="card roulette-main">
          <div className="roulette-slots">
            {Array.from({ length: s.count }, (_, i) => {
              const id = shown[i];
              const w = id ? getWeapon(id) : undefined;
              const g = shownGear[i];
              return (
                <div key={i} className={`roulette-slot ${rolling ? 'rolling' : ''}`}>
                  <span className="roulette-player">{label(i)}</span>
                  <span className="roulette-icon">{id ? <WeaponIcon id={id} /> : <Icon name="casino" />}</span>
                  <span className="roulette-name">{w ? w.name : '？'}</span>
                  <span className="muted body-s">{w ? weaponKit(w.id) : ' '}</span>
                  {s.gear && (
                    <ul className="roulette-gear">
                      {GEAR_PARTS.map((p) => (
                        <GearLine key={p.value} part={p.value} label={p.label} id={g?.[p.value]} />
                      ))}
                    </ul>
                  )}
                  {result[i] && !rolling && (
                    <span className="roulette-slot-actions">
                      {s.gear && <IconButton icon="checkroom" label={`${label(i)}のギアだけ回し直す`} onClick={() => run(i, true)} />}
                      <IconButton icon="restart_alt" label={`${label(i)}だけ回し直す`} onClick={() => run(i)} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="card-actions">
            {text && !rolling && <CopyButton text={text} label="結果をコピー" variant="tonal" />}
            <span className="spacer" />
            <button className="btn filled roulette-go" disabled={!pool.length || !!rolling} onClick={() => run()}>
              <Icon name="casino" />
              {rolling ? '回しています…' : result.length ? 'もう一度回す' : 'ルーレットを回す'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function GearLine(props: { part: GearPart; label: string; id: string | undefined }) {
  const g = props.id ? getGear(props.id) : undefined;
  return (
    <li title={g ? `${props.label}：${g.name}（${g.brand}）` : props.label}>
      {g ? <img src={gearIconUrl(g.id)} alt="" loading="lazy" /> : <span className="roulette-gear-empty">{props.label}</span>}
      <span className="roulette-gear-name">{g ? g.name : props.id === '' ? '対象なし' : '？'}</span>
    </li>
  );
}
