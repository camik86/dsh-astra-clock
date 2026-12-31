# Astra 世界时钟 · dsh-astra-clock

A compact world-clock row above **New Session** in the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) Web sidebar. It starts with two familiar defaults — Beijing (`Asia/Shanghai`) and San José (`America/Los_Angeles`) — and lets you point the row at any IANA time zones you care about.

一个显示在 DeepSeek Harness（DSH）侧栏「新会话」上方的轻量世界时钟挂件。默认显示北京（`Asia/Shanghai`）与圣何塞（`America/Los_Angeles`），你也可以把它换成任意 IANA 时区。


> Verified on DeepSeek Harness 0.3.0-rc.5; loads on 0.4.0-rc.1 with the declared engine range. 已在 DSH 0.3.0-rc.5 上验证，并在声明的引擎范围内验证可在 0.4.0-rc.1 上加载。

## At a glance / 功能

- **Configurable zones** — show 1–4 IANA zones in the order you list them; out of the box it keeps the original two-city pairing. 可配置 1–4 个 IANA 时区，按填写顺序显示；默认沿用原来的两市配对。
- **Right local time** — 24-hour `HH:mm` from the browser's built-in `Intl` data, so daylight saving follows each zone's own rules. 24 小时制 `HH:mm`，由浏览器内置 `Intl` 数据计算，夏令时按各地规则自动切换。
- **Readable labels** — the default pair keeps its familiar 北京 / San José names; other visible labels are the last part of the IANA name, with underscores as spaces (`America/Argentina/Buenos_Aires` → `Buenos Aires`). Hover a clock for its label, zone ID, date and time. 默认时区沿用熟悉的北京 / San José 标签；其他标签取自 IANA 名称最后一段，下划线显示为空格；悬停可看到完整标签、时区 ID、日期与时间。
- **Day context** — a sun/moon icon follows that zone's local hour (06:00–18:00 is day), and a badge marks a calendar day behind or ahead of the first clock (`−1d` / `昨日`, `+1d` / `明日`, or `±Nd`). 太阳/月亮图标按该地当地时间 06:00–18:00 为白天；相对第一个时钟晚或早一天会显示 `−1d` / `昨日`、`+1d` / `明日` 或 `±Nd`。
- **Fits the sidebar** — inherits DSH light/dark theme tokens; narrows type, hides icons, then hides the row when the container is too narrow. A collapsed sidebar leaves the host slot untouched. 继承 DSH 明暗主题变量；变窄时依次缩小字号、隐藏图标、隐藏整排；侧栏折叠时原样渲染宿主内容。
- **Local only** — no account, network request or telemetry. The only runtime peer is `@deepseek-ai/schemastery`, which DSH provides. 纯本地，无账号、无网络请求、无遥测；运行时只需 DSH 已提供的 `@deepseek-ai/schemastery` peer。

## Install / 安装

Requires DSH `>=0.3.0-rc.1 <0.5.0-0` (developed and verified against 0.3.0-rc.5; loads on 0.4.0-rc.1). / 需要 DSH `>=0.3.0-rc.1 <0.5.0-0`（在 0.3.0-rc.5 上开发与验证，并在 0.4.0-rc.1 上验证可加载）。

From npm, once released / 从 npm 安装（发布后）：

```sh
dsh plugin --profile <your-profile> add dsh-astra-clock
```

Directly from GitHub / 直接从 GitHub 安装：

```sh
dsh plugin --profile <your-profile> add github:camik86/dsh-astra-clock
```

The repository ships the prebuilt `client.js`, so no build-script approval is needed. After installing, make sure **Astra Clock** (row id `astra-clock`) is enabled, then look above the **New Session** button. / 仓库已包含构建好的 `client.js`，不需要批准构建脚本。安装后确认 **Astra Clock**（行 id `astra-clock`）已启用，再看「新会话」按钮上方。

Local checkout / 本地目录：

```sh
dsh plugin --profile <your-profile> add ./dsh-astra-clock
```

## Configure / 配置

`timeZones` is the only setting: an ordered array of IANA zone names. Override the bundle's row (`id: astra-clock`) in your profile's `cordis.patch.yml`:

`timeZones` 是唯一配置项：按顺序排列的 IANA 时区名数组。在所用 profile 的 `cordis.patch.yml` 里覆盖本插件的行（`id: astra-clock`）：

```yaml
- id: astra-clock
  name: dsh-astra-clock
  config:
    timeZones:
      - Europe/London
      - Asia/Tokyo
```

A DSH patch replaces the row's whole `config`, so keep every option you want inside that block. Because `timeZones` is a volatile field, DSH forwards an edited value to the open widget without remounting it; if a hand edit is not picked up live, restart DSH. / DSH 的 patch 会整块替换该行的 `config`，需要保留的选项都写在这个块里。`timeZones` 是 volatile 字段，DSH 会把修改同步到已打开的挂件而无需重新挂载；如果手动编辑未被实时拾取，重启 DSH 即可。

| Input / 输入 | Behaviour / 行为 |
|---|---|
| `timeZones` omitted / 未填写 `timeZones` | Shows the default pair. / 显示默认时区对。 |
| `[]`, or no entry is a valid zone / `[]` 或没有任何有效项 | Falls back to the default pair. / 回退到默认时区对。 |
| 1–4 valid IANA names / 1–4 个有效 IANA 时区名 | Shown in order. / 按顺序显示。 |
| More than 4 valid names / 超过 4 个有效时区 | Only the first 4 are shown. / 只显示前 4 个。 |
| Unknown or empty zone name / 未知或空时区名 | Ignored; valid siblings are still shown. / 忽略该项，其他有效时区照常显示。 |
| Duplicates, including aliases of one zone / 重复或同一时区的别名 | Kept once. / 去重后只显示一次。 |
| Non-array `timeZones` or a non-string entry / 非数组或数组内非字符串 | Rejected by the Host config schema before the widget loads. / 在加载挂件前被 Host 配置 schema 拒绝。 |

Invalid zone names never break the clocks that do work: the widget validates each entry with `Intl` and falls back gracefully. / 非法时区名不会弄坏其他时钟：前端用 `Intl` 逐项校验并优雅回退。

## Notes and limits / 已知边界

- Times are `HH:mm` (24-hour, minute precision). The widget recalculates at each minute boundary and on window focus or tab visibility changes; there are no seconds, alarms or date pickers. / 时间精度到分钟（24 小时制），在分钟边界、窗口聚焦或标签页可见性变化时重算；没有秒、闹钟或日期选择。
- Defaults are Beijing and San José (Pacific time), not the viewer's own zone; the plugin does not auto-detect the host time zone. The day-offset badge is relative to the first listed zone. / 默认是北京与圣何塞（太平洋时间），不会读取观看者本地时区；跨日标记相对第一个时区。
- Labels are derived from the IANA name, with friendly 北京 / San José names for the default pair; custom display names are not configurable. Prefer canonical names such as `Asia/Kolkata` for the nicest label. / 标签由 IANA 名称推导，默认时区使用北京 / San José 友好标签，不支持自定义显示名；建议用 `Asia/Kolkata` 这类规范名称。
- Zone validity depends on the browser/runtime's ICU time-zone data. A name an old runtime does not know is skipped like any other invalid entry. / 时区是否有效取决于浏览器或运行时自带的 ICU 数据；旧运行时未知的名称会按非法项跳过。
- The row lives in the expanded sidebar's `sidebar.session.action` slot and hides itself below a 180px container width; it adds no mobile, headless or terminal surface. / 挂件位于展开侧栏的 `sidebar.session.action` 槽位，容器宽度低于 180px 时隐藏；不提供移动端、无界面或终端界面。
- The client face does not ship its own `Config`; the Host half owns the schema and the browser receives synced configuration refs. / 前端不导出自己的 `Config`：schema 只在 Host 半侧，浏览器半侧接收同步的配置引用。

## Develop / 开发

```sh
pnpm install            # installs the @deepseek-ai/schemastery dev dependency used by config.test.js
pnpm test               # node --test clock.test.js config.test.js bundle.test.js
pnpm run build          # regenerates client.js from time.js + ui.js
node --check client.js
```

`time.js` holds the pure time-zone logic and is unit-tested; `ui.js` is the React widget and its styles; `index.js` is the Host schema; `client.js` is generated and committed. / `time.js` 为纯时区逻辑并有单元测试，`ui.js` 是 React 组件与样式，`index.js` 是 Host schema，`client.js` 为生成并提交的产物。

## License / 许可

[MIT](LICENSE) © camik86
