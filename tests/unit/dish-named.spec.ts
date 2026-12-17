import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DISH_ART_KEYS,
  dishNamedImageFile,
  resolveDishArt,
  resolveDishImage,
  resolveDishLocalKey,
  resolveDishNamed,
  resolveDishNamedId,
} from '@/constants/dishImage'
import { DISH_NAME_ALIASES, DISH_NAMED_IMAGES } from '@/constants/dishNamedImages'
import { getLocalImages } from '@/constants/localImages'
import { ART_NAMES } from '../e2e/mock/seed-v6'

/**
 * v8 一菜一图（US-01 升级）：200 个菜名 → 191 张实物图（nNNN）+ 9 个 fallback（gen-*）。
 * 断言数据面与文件面双向对齐：映射表 / 磁盘文件 / resolveDishImage 返回 URL 三者一致。
 */

/** 200 个菜名 = seed ART_NAMES 197 个（与 v6 菜单同源）+ 3 个运营/秒杀菜名 */
const EXTRA_NAMES = ['麻辣烫', '拉面套餐', '汉堡薯条双人餐'] as const
const ALL_NAMES: string[] = [...Object.values(ART_NAMES).flat(), ...EXTRA_NAMES]

/** 9 个主理人目检裁定「爬图跑偏」→ 不用爬图，回落 gen-* 品类图（索引 070/072/073/075/076/085/096/100/195） */
const FALLBACK_ART: Record<string, string> = {
  水果盒子: 'fruit-box',
  鲜果切盒: 'fruit-box',
  什锦鲜果盒: 'fruit-box',
  草莓蓝莓鲜果杯: 'fruit-berry',
  蓝莓鲜果杯: 'fruit-berry',
  杂粮饭轻食碗: 'salad',
  美式咖啡: 'coffee',
  丝绒拿铁: 'coffee',
  芝士蛋糕: 'cake',
}
const FALLBACK_NAMES = Object.keys(FALLBACK_ART)
const NAMED_NAMES = ALL_NAMES.filter((n) => !FALLBACK_NAMES.includes(n))

const NAMED_DIR = resolve(process.cwd(), 'src/assets/images/dishes/named')

describe('v8 菜名清单基线：200 个名字（197 ART_NAMES + 3 运营菜名）', () => {
  it('总数 200 且互不重复；33 个 art key 仍完好', () => {
    expect(ALL_NAMES).toHaveLength(200)
    expect(new Set(ALL_NAMES).size).toBe(200)
    expect(DISH_ART_KEYS).toHaveLength(33)
  })
})

describe('DISH_NAMED_IMAGES / 文件：191 张实物图一一对应', () => {
  it('映射表恰 191 条；9 个 fallback 不在表内；键 ⊆ 200 名单', () => {
    const keys = Object.keys(DISH_NAMED_IMAGES)
    expect(keys).toHaveLength(191)
    expect(new Set(keys).size).toBe(191)
    for (const name of FALLBACK_NAMES) {
      expect(DISH_NAMED_IMAGES[name], `fallback ${name} 不应出现在一菜一图表`).toBeUndefined()
    }
    for (const name of NAMED_NAMES) {
      expect(DISH_NAMED_IMAGES[name], `${name} 应命中一菜一图`).toMatch(/^n\d{3}$/)
    }
    expect(new Set(keys)).toEqual(new Set(NAMED_NAMES))
  })

  it('191 个 id 互不相同、都在 n000–n199 内，且磁盘文件全部存在', () => {
    const ids = Object.values(DISH_NAMED_IMAGES)
    expect(new Set(ids).size).toBe(191)
    for (const id of ids) {
      expect(id).toMatch(/^n\d{3}$/)
      expect(Number(id.slice(1))).toBeGreaterThanOrEqual(0)
      expect(Number(id.slice(1))).toBeLessThan(200)
      const file = resolve(NAMED_DIR, `${id}.webp`)
      expect(existsSync(file), `缺少实物图 ${file}`).toBe(true)
    }
  })

  it('磁盘 named 目录恰 191 个 nNNN.webp（与映射表集合全等），无 9 个 fallback 索引文件', () => {
    const files = readdirSync(NAMED_DIR).filter((f) => f.endsWith('.webp'))
    expect(files).toHaveLength(191)
    const fileIds = new Set(files.map((f) => f.replace(/\.webp$/, '')))
    expect(fileIds).toEqual(new Set(Object.values(DISH_NAMED_IMAGES)))
  })

  it('单张 ≤18KB，总量 ≤2.2MB（构建脚本红线）', () => {
    const sizes = Object.values(DISH_NAMED_IMAGES).map((id) => {
      const buf = readFileSync(resolve(NAMED_DIR, `${id}.webp`))
      return buf.length
    })
    expect(Math.max(...sizes)).toBeLessThanOrEqual(18 * 1024)
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(Math.floor(2.2 * 1024 * 1024))
  })

  it('getLocalImages 命中全部 191 个 dishes/named/nNNN key', () => {
    const map = getLocalImages()
    const misses = Object.values(DISH_NAMED_IMAGES).filter((id) => !map[`dishes/named/${id}`])
    expect(misses).toEqual([])
  })
})

describe('9 个 fallback：不在 named 表 → 回落 art 品类图（gen-*）', () => {
  it('resolveDishArt 命中预期 art（fruit-box/fruit-berry/salad/coffee/cake）', () => {
    for (const [name, art] of Object.entries(FALLBACK_ART)) {
      expect(DISH_NAMED_IMAGES[name], `${name} 不应进 named 表`).toBeUndefined()
      expect(resolveDishNamedId(name), `${name} 不应解析出 named id`).toBeNull()
      expect(resolveDishNamed(name), `${name} 无 named URL`).toBeNull()
      expect(resolveDishArt(name), `${name} art`).toBe(art)
      expect(resolveDishLocalKey(name), `${name} 本地 key`).toBe(`dishes/gen-${art}`)
      const url = resolveDishImage(name)
      expect(url, `${name} 应回落 gen-${art}`).toContain(`dishes/gen-${art}.webp`)
      expect(existsSync(resolve(process.cwd(), `src/assets/images/dishes/gen-${art}.webp`))).toBe(
        true,
      )
    }
  })

  it('5 个 fallback art 去重后 = 5 张 gen-*（9 → 5）；none 撞 named', () => {
    const urls = new Set(FALLBACK_NAMES.map((n) => resolveDishImage(n)))
    expect(urls.size).toBe(5)
    for (const url of urls) expect(url).not.toContain('dishes/named/')
  })
})

describe('指认菜名：具体 id 与别名', () => {
  it('旧 3 店/秒杀关键菜名 → 预期 named id', () => {
    const cases: Array<[string, string]> = [
      ['宫保鸡丁饭', 'n008'],
      ['黄焖鸡米饭', 'n012'],
      ['老北京炸酱面', 'n031'],
      ['刀削面', 'n034'],
      ['珍珠奶茶', 'n042'],
      ['香辣炸鸡', 'n103'],
      ['矿泉水 550ml', 'n162'],
      ['麻辣烫', 'n197'],
      ['拉面套餐', 'n198'],
      ['汉堡薯条双人餐', 'n199'],
    ]
    for (const [name, id] of cases) {
      expect(DISH_NAMED_IMAGES[name], name).toBe(id)
      expect(resolveDishNamedId(name), name).toBe(id)
      expect(resolveDishImage(name), name).toMatch(new RegExp(`dishes/named/${id}\\.webp$`))
      expect(resolveDishLocalKey(name), name).toBe(`dishes/named/${id}`)
    }
  })

  it('别名：珍珠奶茶（中杯）→ 珍珠奶茶（n042），读写前后 trim 一致', () => {
    expect(DISH_NAME_ALIASES['珍珠奶茶（中杯）']).toBe('珍珠奶茶')
    expect(resolveDishNamedId('珍珠奶茶（中杯）')).toBe('n042')
    expect(resolveDishImage('珍珠奶茶（中杯）')).toBe(resolveDishImage('珍珠奶茶'))
    expect(resolveDishNamedId('珍珠奶茶(中杯)')).toBe('n042')
    expect(resolveDishImage('  刀削面  ')).toBe(resolveDishImage('刀削面'))
    expect(resolveDishNamedId('')).toBeNull()
    expect(resolveDishNamedId('  ')).toBeNull()
  })

  it('别名表所有目标（正名或 id）都能落到 DISH_NAMED_IMAGES', () => {
    for (const [alias, target] of Object.entries(DISH_NAME_ALIASES)) {
      const id = DISH_NAMED_IMAGES[target] ?? (/^n\d{3}$/.test(target) ? target : null)
      expect(id, `${alias} → ${target}`).toMatch(/^n\d{3}$/)
      expect(resolveDishNamedId(alias)).toBe(id)
    }
  })

  it('刀削面 ≠ 老北京炸酱面（不同文件，不再撞同一张品类图）', () => {
    const a = resolveDishImage('刀削面')
    const b = resolveDishImage('老北京炸酱面')
    expect(a).not.toBe(b)
    expect(a).toContain('n034')
    expect(b).toContain('n031')
  })
})

describe('全量 200 菜名：图物一一对应（不撞图、不含旧错配素材）', () => {
  it('191 个 named 全不同且均命中 named/；全量去重后 = 196（191 named + 5 gen fallback）', () => {
    const namedUrls = NAMED_NAMES.map((n) => resolveDishImage(n))
    for (let i = 0; i < namedUrls.length; i++) {
      const url = namedUrls[i]!
      expect(url, NAMED_NAMES[i]).toMatch(/dishes\/named\/n\d{3}\.webp$/)
      expect(url).not.toContain('/gen-')
    }
    expect(new Set(namedUrls).size).toBe(191)

    const allUrls = ALL_NAMES.map((n) => resolveDishImage(n))
    expect(new Set(allUrls).size).toBe(196)
    for (const url of allUrls) {
      expect(url).not.toMatch(/dish-[345]|guess-|shop-|misc\/|rice-[ab]/)
    }
  })

  it('dishNamedImageFile 直取：命中 n008 / 缺失 id 走相对路径兜底', () => {
    expect(dishNamedImageFile('n008')).toContain('dishes/named/n008.webp')
    expect(dishNamedImageFile('n999')).toBe('/src/assets/images/dishes/named/n999.webp')
  })

  it('未知菜名（不在 200 名单）→ 仍走 art 品类图，绝不抛错', () => {
    expect(resolveDishNamedId('神秘料理')).toBeNull()
    expect(resolveDishImage('神秘料理', '奶茶')).toContain('dishes/gen-milk-tea.webp')
    expect(resolveDishImage('', '水果')).toContain('dishes/gen-fruit-platter.webp')
  })
})
