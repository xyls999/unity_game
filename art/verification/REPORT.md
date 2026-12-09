# 万骨王庭试玩验收记录

本记录覆盖 Three.js / Colyseus 的网页试玩，不代表全内容发行验收，不是虚幻引擎画面。

| 项目 | 证据 |
|---|---|
| TypeScript / 生产构建 | 客户端 `tsc --noEmit` 返回 0；`npm run build` 的 Vite 输出 `✓ built in 1.48s`。原始日志：`E:/game/logs/royal-build-final.log`。 |
| 网络回归 | `npm test`：`ℹ tests 19`、`ℹ pass 19`、`ℹ fail 0`；另一次直接运行编译后的套件也为 19/19。日志：`E:/game/logs/royal-test-final.log`、`royal-test-2.log`。 |
| 单人模型 | 浏览器确认实际装配模型，不仅是文件返回 HTTP 200：`menu: live sword guard model mounted`、`combat: live sword guard model mounted`。[大厅](menu-2.5d.png) / [普通战斗](combat-2.5d.png)。 |
| 双人模型 | 两个真实 Chrome 客户端走建房、房间码加入、分别选择剑卫与道士并准备；两边均装配双方模型。日志分别为 `Client 1: playing, sword guard and taoist rigs mounted` 和 `Client 2: playing, sword guard and taoist rigs mounted`。[客户端 A](duo-1.png) / [客户端 B](duo-2.png)。 |
| 骨王玩法 | 浏览器录制日志：`telegraph @35 → E input @48 → confirmed parry → confirmed ultimate (372 captured frames)`；迎击与绝技已收到服务端确认。视频编码为 1172×720、约 6.97 秒。[连续录像](crown-parry.mp4) / [关键帧](crown-parry-strip.jpg) / [施法截图](crownfall.png)。视频编码帧率不等于性能基准。 |

## 复现

启动本地客户端和服务端，再用启用远程调试的 Chrome 和 Node 24 执行下列命令。脚本默认连接 9236，可用 `CHROME_CDP_PORT` 改端口；录像另需 FFmpeg。

```sh
node scripts/check-rig-browser.mjs
node scripts/check-crown-demo.mjs
node scripts/check-live-duo.mjs
node scripts/record-crown-demo.mjs
```

## 分工与限制

- `doubao --model person-glm-5-3-261111 --effort high` 实际复核骨王与三个新增职业的平衡。建议记录于 `E:/game/logs/glm-demo-review.log`；DPS、职业横向平衡和更多设备上的成功率仍需实测，未把建议当成已实现数值。
- 新增 3D 模型和材质用公开授权资产，头像为模型渲染；署名见 [MODEL-CREDITS.md](../../apps/client/public/models/MODEL-CREDITS.md)。不等同于用 SeedDream 5.0 Pro 补齐新增立绘、图标与特效原画。
- 独立初审：UI 布局、色板通过；动作证据不足、中文小字对比、普通波次截图中的加载占位及大招光效叠加退回。之后修正截图验收条件，降低湿面高光，骨王试玩去除额外道具泛滥叠效，提高说明与技能栏字号，再用上述浏览器脚本复验。
- **独立复审：本试玩通过，有备注。** 大厅与战斗 UI、冷蓝暖橙色板、录像抽帧动作顺序、中文可读性通过。大招标题短时压住剑卫名牌仍为低优先级问题。复审只覆盖大厅、普通首波、试玩骨王迎击接 R 和双人首波；未验证多技能叠加、高密度战斗、全职业全流程或跨设备性能。
