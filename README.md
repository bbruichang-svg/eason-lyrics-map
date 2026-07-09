# 🎵 Eason歌词足迹打卡地图

> 陈奕迅歌迷专属全球歌词地标互动地图 — 实地GPS打卡 / 云打卡点亮足迹，留存城市听歌故事

![Tech Stack](https://img.shields.io/badge/Next.js%2016-000000?style=flat&logo=next.js)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-06B6D4?style=flat&logo=tailwindcss)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel)

## 🔗 快速链接

- [数据库建表脚本](./supabase/schema.sql)
- [点位种子数据](./supabase/seed-places-v3.sql)（由 `npm run gen:seed` 从 `src/data/locations.ts` 生成）
- [旧库迁移脚本](./supabase/migrations/0001_unify_slug.sql)

## ✨ 功能一览

| 功能 | 状态 |
|------|------|
| 🌍 3D 地球歌词地标探索（Three.js / R3F） | ✅ |
| 🕰️ 年代轴 + 类型图例浏览 | ✅ |
| 📍 GPS实地打卡（≤500米核验） | ✅ |
| ☁️ 情怀云打卡（无限制） | ✅ |
| 👤 邮箱/谷歌登录（Supabase Auth） | ✅ |
| 📸 打卡图片上传（自动压缩） | ✅ |
| 📊 个人足迹统计 + 时间线 + 数据图表 | ✅ |
| 💬 点位评论互动 | ✅ |
| 📱 全端自适应 | ✅ |
| 🚀 Vercel 一键部署 | ✅ |

## 🛠️ 技术栈

- **前端**：Next.js 16.2.9 (App Router) + TailwindCSS + React 19
- **3D**：`@react-three/fiber` + `three`（3D 地球主页）
- **迷你地图**：`react-leaflet` + Leaflet（仅个人主页足迹图）
- **数据库**：Supabase (PostgreSQL + RLS 行级权限)
- **鉴权**：Supabase Auth（邮箱 + Google 登录）
- **存储**：Supabase Storage（图片上传）
- **部署**：Vercel（自动SSL + CDN）

> **无服务器、零运维、全程免费套餐**

## 🚀 快速开始

### 前置条件

- Node.js 20+（Next 16 要求 `>=20.9.0`）
- Supabase 项目（免费版即可）
- Vercel 账号（可选，用于部署）

### 1. 克隆项目

```bash
git clone <your-repo-url>
cd eason-map
```

### 2. 配置环境变量

```bash
cp .env.local.example .env.local
```

编辑 `.env.local`，填入你的 Supabase 项目信息：

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 3. 配置 Supabase

在 [Supabase Dashboard](https://supabase.com) 中：

1. **创建项目**（选择免费版）
2. **执行 SQL 建表**：打开 SQL Editor，粘贴执行 `supabase/schema.sql`
3. **生成并导入点位数据**：
   ```bash
   npm install
   npm run gen:seed   # 从 src/data/locations.ts 生成 supabase/seed-places-v3.sql
   ```
   再在 SQL Editor 执行 `supabase/seed-places-v3.sql`
   > 旧库（已有 `songs_places` 但无 `slug` 列）：执行 `supabase/migrations/0001_unify_slug.sql`
4. **创建 Storage Bucket**：
   - Storage → 创建名为 `checkin-photos` 的公开 bucket
   - 设置 RLS 策略（允许认证用户上传）
5. **配置 Auth 设置**：
   - Authentication → Settings → 启用邮箱登录
   - 添加 Google OAuth 凭据（可选）

### 4. 本地运行

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

### 5. 部署到 Vercel

> ⚠️ **部署前必读**：若 `.env.local` 里设置了 `NEXT_PUBLIC_TEST_USER_EMAIL` / `NEXT_PUBLIC_TEST_USER_PASSWORD`（开发用自动登录），**务必先删除这两行**。`NEXT_PUBLIC_` 前缀的变量会被打进客户端 bundle，上线后会泄露测试账号凭据。Vercel 的环境变量里也不要配置这两项。

```bash
git add .
git commit -m "init: Eason歌词足迹地图"
git push
```

在 Vercel 中导入仓库 → 自动识别 Next.js → 添加环境变量（仅 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`）→ 部署完成 🎉

## 📁 项目结构

```
src/
├── app/
│   ├── page.tsx              # 首页（3D 地球探索）
│   ├── layout.tsx            # 根布局 + metadata
│   ├── globals.css           # 全局样式 + HUD + 主题
│   ├── login/page.tsx        # 登录页
│   ├── profile/page.tsx      # 个人中心 + 迷你足迹地图
│   ├── profile/MiniMap.tsx   # Leaflet 迷你地图
│   ├── checkin/[id]/page.tsx # 打卡页（slug 路由）
│   └── place/[id]/page.tsx   # 点位详情 + 评论（slug 路由）
├── components/
│   ├── Globe3D.tsx           # 3D 地球（R3F/Three.js）
│   ├── GlobeCityCard.tsx     # 选中城市卡片
│   ├── PetalField.tsx       # 花瓣氛围层
│   ├── AuthProvider.tsx      # 登录态上下文
│   ├── BottomNav.tsx         # 底部导航
│   ├── SharePoster.tsx       # 打卡分享海报
│   ├── CheckinCelebration.tsx# 打卡庆祝动画
│   ├── CheckinCharts.tsx     # 足迹数据图表
│   ├── CalendarHeatmap.tsx   # 打卡日历热力图
│   ├── LoadingSpinner.tsx    # 加载态
│   └── ui/button.tsx         # 通用按钮
├── data/
│   └── locations.ts          # 地标数据（单一事实源，3D 地球/卡片/checkin/seed 均源于此）
├── hooks/
│   ├── useCheckins.ts        # 打卡记录 Hook
│   └── useWishlist.ts        # 想去清单 Hook（localStorage）
├── lib/
│   ├── supabase.ts           # Supabase 客户端
│   └── utils.ts              # cn + 路由参数解码
├── types/
│   └── database.ts           # Supabase 表类型
└── utils/
    ├── constants.ts          # 全局常量
    ├── cache.ts              # 简易缓存
    ├── distance.ts           # 距离计算
    └── image.ts              # 图片压缩
scripts/
└── gen-places-seed.ts        # 从 locations.ts 生成 seed-places-v3.sql
supabase/
├── schema.sql                # 建表 + RLS + 触发器
├── seed-places-v3.sql        # 点位种子（生成产物）
├── seed-places.sql / v2.sql  # 旧版种子（保留参考）
└── migrations/
    └── 0001_unify_slug.sql   # 旧库加 slug 列迁移
```

## 📐 视觉规范

Misty Garden 暖色调（详见 `tailwind.config.mjs` / `globals.css`）：

- **主色**：鎏金 `#d8902f`
- **文字**：米白 `#eee7d9`
- **辅色**：深岩灰 `#66747c`
- **类型图例**（年代轴底部）：LYRIC / LIVE / MV / HOME / MEMORY，配色见 `src/app/page.tsx` 的 `GENRES`

## 📄 版权声明

本网站仅展示歌词短句，不展示完整歌词或音频内容。
歌词版权归属所属唱片公司，本网站仅歌迷非公益情怀使用。
如版权方认为存在侵权，请联系下架。

## 📋 许可证

MIT
