<p align="right">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="扑克卡牌动效工坊 Poker Card Studio 3D WebGL 扑克演出主视觉">
</p>

<p align="center">
  <a href="https://poker-card-studio.xiaosang.cc/"><strong>在线体验</strong></a> ·
  <a href="https://github.com/holynova/poker-card-studio"><strong>GitHub 仓库</strong></a> ·
  <code>v1.0.4</code>
</p>

<p align="center">
  <img src="./assets/screenshot.png" width="100%" alt="扑克卡牌动效工坊实机截图：经典绿绒台德州荷官牌局与姚记 990 牌叠">
</p>

**扑克卡牌动效工坊（Poker Card Studio）** 是基于 Three.js、React 19、TypeScript 与自定义 GPU 顶点形变着色器打造的 3D 扑克卡牌交互动效舞台。全副 54 张牌按真实纸厚与 3D 倒角建模，配程序化 Web Audio 拟音与全量 3D 零穿模物理校验。

## 核心特性

- **12 幕完整连播（91.4 秒）**：三行展牌合叠、花式切牌阵（Charlier & Sybil）、弹洗交错拱桥、长条波浪翻牌、翻叠单手开扇、空中飞牌瀑布、魔术旋切变牌、德州荷官牌局、搓牌窥视翻面（支持手动滑块搓牌）、四人发牌亮底、螺旋莲花牌阵与终场大展抽王。
- **5 款卡面 × 6 款卡背实时切换**：默认采用经典雕版牌面 + 国民姚记 990 玫红大理石流纹背，内置姚记 258 红格背、姚记 958 蓝纹背、小 Z 潮玩、古典欧式、黑曜鎏金、瑞士极简、鎏金星辰与和风青波。
- **影棚级实时光影与接触阴影**：全分辨率 32-bit 深度缓冲屏幕空间接触阴影（SSCS）+ 双半径 Micro-HBAO 缝隙遮蔽、45° 微倒角蓝芯纸边、微亚麻压纹 PBR 质感、选择性景深虚化，以及 5 套可一键切换的桌面布光（暖亚麻柔光、经典绿绒台、胡桃木微光、暗房聚光灯、柔白摄影棚）。
- **零穿模回归保障**：内置 15 轴 3D SAT 碰撞与形变穿地检测套件，25fps 多随机种子全量零穿透通过。

## 本地运行

```bash
pnpm install
pnpm dev
```

类型检查、全量碰撞测试与生产构建：

```bash
pnpm typecheck && pnpm test && pnpm build
```

## 快捷键

| 操作 | 按键 |
| --- | --- |
| 播放 / 暂停 | `Space` |
| 切换第 1–12 幕 | `1`–`9`、`0`、`-`、`=` 或 `←` / `→` |
| 切换影棚布光 | `L` |
| 切换随机手感 | `S` |
| 纯净全屏 / 静音 / 重置镜头 | `H` / `M` / `R` |

## 扫码体验

扫码访问 [https://poker-card-studio.xiaosang.cc/](https://poker-card-studio.xiaosang.cc/)：

<p align="left">
  <img src="./assets/qr.png" width="160" alt="扑克卡牌动效工坊在线体验二维码">
</p>
