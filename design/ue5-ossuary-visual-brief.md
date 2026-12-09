# 万骨王庭 UE5 画质样板 · 视觉与交付范围

## 参考与边界

- 视觉参考：[原视频](https://www.youtube.com/watch?v=peHi4w1SKEA)（Can It Code?）与[可访问的转载](https://www.bilibili.com/video/BV1ZEWj6qE8S/)。已核对转载的 0:09 和 5:18 战斗画面、1:04 火焰素材、2:42 怪物模型。参考它在俯视镜头下对泥石、苔藓、骨布和火光的层次处理，以及特效与人物动作的同步。不复制资源、造型或 UI 布局。
- 本机 `nvidia-smi`：NVIDIA GeForce RTX 5070 Ti Laptop GPU，12227 MiB，驱动 616.56。检查时未找到已注册的 Unreal Editor 和 Epic Games Launcher。硬件信息不是性能测试。
- 不再以像素帧、体素、低模替身或大块发光圆环作为成品主视觉。原网页 Demo 保留，不能把它包装成 UE5 演示。此前对新绘制资产的授权与生成流程继续适用。

## 第一关：能玩的固定俯视角骨王战

| 项目 | 交付验收 |
|---|---|
| 模型与材质 | 剑卫与万骨王换为写实比例的可动画骨骼网格，战斗镜头可辨金属鳞片、布料与骨骼；环境静态网格用扫描石材、碎石与苔藓，不让高斯模糊替代近处实物。检查资产授权。 |
| 灯光 | DX12，Lumen 全局光照与反射，Nanite 用于合适的静态环境，虚拟阴影贴图负责接地。冷湿的地面与暖火光分层，角色不靠亮描边才看得见。 |
| 技能 | Niagara 将剑光、落地冲击、碎石、火星与残烟分别做成层；不以像素图或通用圆环表现每个大招。先验证剑卫的七剑·定点镇压与道士的召灵·持续支援，动作、轮廓、时序和作用都不同。其余职业另有迁移验收，不先宣布完成。 |
| UI | 重做中文 HUD、血条和技能栏；图标用清晰的非像素素材，预警和角色血量的层级高于装饰。 |
| 操作 | 保留固定 2.5D 镜头、WASD 与鼠标左键按光标方向手动普攻，剑卫保留 E 迎击、R 绝技。 |
| 流送 | 先在本机/LAN 验证 UE5 Standalone 或打包后的浏览器串流；实际检查编码帧率和输入延迟，再评估公开部署。双人要验证独立输入与玩家视角，不能把同一条可观看的串流当成双人联机已经做完。 |

目标 1080p/60，仅作画质与调优目标。用与现有 Demo 相同构图的实机录像对比材质近景、角色轮廓和三段技能（起手、命中、消散），以实测帧时间与接收端录像判断是否达标。UE5 与现有联机状态层的接入方式需在样板跑通后验证，不把现有 TypeScript 渲染器或 15 个职业演出宣称为已迁移。

## 安装门槛

通过 [Epic Games Launcher](https://store.epicgames.com/download) 登录并安装 UE 5.7 或更新稳定版，建议放在 `E:/Epic Games/`；采用与安装版本匹配的 Pixel Streaming 插件及基础设施。[Epic 官方安装文档](https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine) · [串流入门](https://dev.epicgames.com/documentation/en-us/unreal-engine/getting-started-with-pixel-streaming-in-unreal-engine)。完成前只处于美术与迁移方案阶段，无 UE 实机版本。
