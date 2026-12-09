# -*- coding: utf-8 -*-
"""
Echoes of the Deep — art/asset build helper.

Responsibilities (art-only, no game business code):
  1. Downscale AI-generated source art into runtime derivatives under assets/art/runtime/.
  2. Collect dimensions / sha256 / byte size for every shipped runtime file.
  3. Emit assets/manifest.json (Phaser BootScene preload registry) and
     art/generation-log.md (prompt <-> generated image relationship).

Run:  python art/tools/build_art_assets.py
"""
import hashlib
import json
import os
import re
from datetime import datetime, timezone

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ASSETS = os.path.join(ROOT, "assets")
ART = os.path.join(ROOT, "art")
RUNTIME = os.path.join(ASSETS, "art", "runtime")

# ---------------------------------------------------------------------------
# AI-generated custom art (model: seedream_5.0_pro)
# Prompts are recorded verbatim; cdnUrl is the real short URL returned by
# image_gen at generation time. Local source PNGs live next to runtime/.
# ---------------------------------------------------------------------------

AI = [
    {
        "key": "menu_main",
        "category": "scenes",
        "id": "scene_main_menu",
        "name_zh": "主菜单主视觉",
        "sourceRel": "assets/art/menu_main.png",
        "runtimeRel": "assets/art/runtime/menu_main.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/pT2i3O2Mjm",
        "type": "image",
        "purpose": "主菜单背景；标题文字由引擎后期排版，图内不含文字",
        "prompt": (
            "精致16-bit像素艺术，暗黑地牢奇幻俯视动作Roguelike主菜单主视觉，16:9宽幅。"
            "画面：黑水岸边俯望无终裂谷，半淹的歪斜墓碑与沉入深渊的尖塔废墟，细雾，冷水中缓慢的倒影；"
            "近岸三名兜帽残响战士背影并立；右下角一小堆营火余辉，暖橙色轮廓光仅作小面积点缀；"
            "画面上方与中央留出大片平静暗空，供后期代码排版标题。主色冷蓝灰、苔绿、锈骨色。"
            "像素簇清晰、抖动阴影，1280x720下清楚可读。画面中不出现任何文字、字母、数字、水印、emoji、UI边框。"
        ),
    },
    {
        "key": "camp_rest",
        "category": "scenes",
        "id": "scene_camp_rest",
        "name_zh": "营地休息页背景",
        "sourceRel": "assets/art/camp_rest.png",
        "runtimeRel": "assets/art/runtime/camp_rest.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/Lvju2pwQsZ",
        "type": "image",
        "purpose": "两轮回显之间的休息营地背景；篝火光圈为安全边界视觉",
        "prompt": (
            "精致16-bit像素艺术，16:9营地休息页背景。沉渊深处黑水边缘的粗石木架暂息营地：中央篝火，"
            "暖橙色光圈是回声不敢踏入的安全边界；旁侧铁匠棚、晾着药草的青苔木架、雾中守望箭塔剪影，"
            "木箱与摞起的轮回残页。四周黑暗为冷蓝灰与苔绿，氛围温暖而忧郁。像素簇清晰，1280x720可读。"
            "不出现正对镜头的人物，不出现任何文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "hero_warrior",
        "category": "heroes",
        "id": "hero_warrior",
        "name_zh": "剑卫",
        "sourceRel": "assets/art/heroes/hero_warrior.png",
        "runtimeRel": "assets/art/runtime/heroes/hero_warrior.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/By12qmsRen",
        "type": "portrait",
        "purpose": "剑卫 Bladewarden 选人/营地肖像；盾+剑轮廓可映射俯视角单位",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，背景纯暗。角色：剑卫Bladewarden，近战盾卫老兵，"
            "宽肩，左臂凹陷钢筝形盾牌，右手带旧短剑，磨损蓝钢板甲内搭苔绿锁子衣，短深色头发，脸上有旧疤，"
            "表情沉毅；盾面一枚余辉暖橙铆钉作小面积强调，冷蓝灰照明。装备轮廓清晰，可映射到俯视角游戏。"
            "居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "hero_ranger",
        "category": "heroes",
        "id": "hero_ranger",
        "name_zh": "游猎",
        "sourceRel": "assets/art/heroes/hero_ranger.png",
        "runtimeRel": "assets/art/runtime/heroes/hero_ranger.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/7M5fiYxkjp",
        "type": "portrait",
        "purpose": "游猎 Wildstrider 选人/营地肖像；弓与箭袋轮廓可映射俯视角单位",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，背景暗蓝灰带淡淡苔绿雾。角色：游猎Wildstrider，"
            "瘦削矫健身形，苔绿兜帽斗篷内搭冷色皮甲，反曲弓斜持，箭袋插羽箭，眼神警觉狭长，面容风霜。"
            "装备轮廓清晰，可映射到俯视角游戏。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "hero_mage",
        "category": "heroes",
        "id": "hero_mage",
        "name_zh": "符法师",
        "sourceRel": "assets/art/heroes/hero_mage.png",
        "runtimeRel": "assets/art/runtime/heroes/hero_mage.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/qMWhmdlCYC",
        "type": "portrait",
        "purpose": "符法师 Runeweaver 选人/营地肖像；铭文纹路与残页袋为身份线索",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，背景纯暗。角色：符法师Runeweaver，纤瘦身板，"
            "深蓝灰长袍配锈骨色铭文镶边，指尖与领口残留淡青色铭文灼烧纹路，随身小皮袋装残页，神情观察而平静。"
            "装备轮廓清晰，可映射到俯视角游戏。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "commander_vicar",
        "category": "commanders",
        "id": "commander_vicar",
        "name_zh": "深渊代理",
        "sourceRel": "assets/art/commanders/commander_vicar.png",
        "runtimeRel": "assets/art/runtime/commanders/commander_vicar.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/i9uGKjQnjI",
        "type": "portrait",
        "purpose": "三人对抗模式指挥官肖像；腐化影子为阵营视觉线索",
        "prompt": (
            "精致16-bit像素艺术，单人半身肖像，方形构图，背景纯暗。角色：深渊代理Vicar of the Deep，"
            "旧守誓军第一副将回声，高挺克制的身形，锈骨色军官长大衣内搭冷蓝灰旧甲，面容苍白而沉稳，"
            "肩后拖出一缕与本体不符的暗紫灰腐化影子，一手按在佩剑柄上；冷而有威严的压迫感，没有外露怪物特征。"
            "居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "boss_dark_fairy",
        "category": "bosses",
        "id": "boss_dark_fairy",
        "name_zh": "暗林妖精",
        "sourceRel": "assets/art/bosses/boss_dark_fairy.png",
        "runtimeRel": "assets/art/runtime/bosses/boss_dark_fairy.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/kgv2VDv9UX",
        "type": "portrait",
        "purpose": "Boss 战预告与结算肖像；荆棘翅膀/花冠对应荆棘祭坛荒野",
        "prompt": (
            "精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗荆棘。角色：暗林妖精Dark Fairy，"
            "浮空纤细身形，残破苔绿与浅色叶片长裙，碎裂虫翼般的荆棘翅膀，黯淡花冠，被侵蚀的倦怠眼眸，"
            "身周浮着微弱孢子光点；苔绿、冷蓝灰与暗锈色调。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "boss_abyssal_colossus",
        "category": "bosses",
        "id": "boss_abyssal_colossus",
        "name_zh": "深渊巨像",
        "sourceRel": "assets/art/bosses/boss_abyssal_colossus.png",
        "runtimeRel": "assets/art/runtime/bosses/boss_abyssal_colossus.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/g5UpFrQCGG",
        "type": "portrait",
        "purpose": "Boss 战预告与结算肖像；甲片拼合空架+核心微光",
        "prompt": (
            "精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗熔炉。角色：深渊巨像Abyssal Colossus，"
            "由无数锈蚀旧甲片、盾牌与残兵器拼合的高大轮廓，胸甲内部是空无一物的空架，核心透出一点余辉暖橙微光；"
            "冷钢与锈骨色调，肩甲带旧链。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "boss_king_of_bones",
        "category": "bosses",
        "id": "boss_king_of_bones",
        "name_zh": "万骨之王",
        "sourceRel": "assets/art/bosses/boss_king_of_bones.png",
        "runtimeRel": "assets/art/runtime/bosses/boss_king_of_bones.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/Xen7qlrttd",
        "type": "portrait",
        "purpose": "Boss 战预告与结算肖像；骨冠+断裂佩剑对应守誓主将",
        "prompt": (
            "精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗墓园。角色：万骨之王King of Ten Thousand Bones，"
            "戴锈蚀骨冠的骸骨老将，破碎守誓者胸甲，持断裂佩剑，空洞眼窝中有冷蓝灰回声微光，旧式军人直立姿态；"
            "锈骨、冷蓝灰色调。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "boss_echo_matriarch",
        "category": "bosses",
        "id": "boss_echo_matriarch",
        "name_zh": "渊心回响",
        "sourceRel": "assets/art/bosses/boss_echo_matriarch.png",
        "runtimeRel": "assets/art/runtime/bosses/boss_echo_matriarch.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/wUK9VvQx8j",
        "type": "portrait",
        "purpose": "深层 Boss 预告与结算肖像；多重叠面+胸口余辉丝线",
        "prompt": (
            "精致16-bit像素艺术，单人Boss肖像，方形构图，背景暗回廊镜像。角色：渊心回响Echo Matriarch，"
            "历代阵亡残响记忆聚合体，半透明层叠女性剪影，边缘分裂成多张重叠的幽灵面孔与镜像轮廓，"
            "冷蓝灰与苍白雾气，胸口一根细余辉暖橙丝线。居中单人，无其他人物。不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_drowned_necropolis",
        "category": "biomes",
        "id": "biome_drowned_necropolis",
        "name_zh": "溺亡墓园",
        "sourceRel": "assets/art/biomes/biome_drowned_necropolis.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_drowned_necropolis.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/FktVQWWmRY",
        "type": "background",
        "purpose": "区域背景/转场插画；齐踝黑水、斜碑浮棺、慢半拍倒影",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。溺亡墓园：齐踝黑水，"
            "歪斜墓碑与浮棺，湿墙苔痕，水面倒影比本体慢半拍；主色冷蓝灰与苔绿，薄雾。像素簇清晰，1280x720可读。"
            "不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_briar_wilds",
        "category": "biomes",
        "id": "biome_briar_wilds",
        "name_zh": "荆棘祭坛荒野",
        "sourceRel": "assets/art/biomes/biome_briar_wilds.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_briar_wilds.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/7mU3ebmIf8",
        "type": "background",
        "purpose": "区域背景/转场插画；血色荆棘、旧教石台、残幡",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。荆棘祭坛荒野："
            "血色暗荆棘缠绕旧教石台，残幡断旗，暗红植被，零星野火花斑；锈骨色石与苔绿、暗锈红。"
            "像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_bone_forge",
        "category": "biomes",
        "id": "biome_bone_forge",
        "name_zh": "熔骨工坊",
        "sourceRel": "assets/art/biomes/biome_bone_forge.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_bone_forge.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/PirIkxjnIm",
        "type": "background",
        "purpose": "区域背景/转场插画；赤红熔沟、骸骨构件、悬锤风箱",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。熔骨工坊：赤红熔沟、"
            "骸骨构件、悬锤与风箱火光，铁渣碎屑，热浪扭曲；锈骨与冷钢为主，余辉暖橙仅用于熔沟火光。"
            "像素簇清晰，1280x720可读。不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_echo_corridor",
        "category": "biomes",
        "id": "biome_echo_corridor",
        "name_zh": "回声回廊",
        "sourceRel": "assets/art/biomes/biome_echo_corridor.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_echo_corridor.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/q58JiOcyCl",
        "type": "background",
        "purpose": "区域背景/转场插画；重复拱门、墙面残像、雾状波纹、熄灯",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。回声回廊：重复自身的拱门与廊道，"
            "墙面残像，雾状波纹，熄灭的壁灯，脚步回声错位感；冷蓝灰为主，深阴影。像素簇清晰，1280x720可读。"
            "不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_tidal_caverns",
        "category": "biomes",
        "id": "biome_tidal_caverns",
        "name_zh": "潮鸣石窟",
        "sourceRel": "assets/art/biomes/biome_tidal_caverns.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_tidal_caverns.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/Guia2bz0uF",
        "type": "background",
        "purpose": "区域背景/转场插画；钟乳石、暗河反光、萤光水母",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。潮鸣石窟：钟乳石，暗河反光，"
            "漂浮萤光水母，湿滑岩壁，滴水节奏；苔绿与暗青冷光。像素簇清晰，1280x720可读。"
            "不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "biome_spire_ruins",
        "category": "biomes",
        "id": "biome_spire_ruins",
        "name_zh": "渊顶废墟",
        "sourceRel": "assets/art/biomes/biome_spire_ruins.png",
        "runtimeRel": "assets/art/runtime/biomes/biome_spire_ruins.png",
        "runtimeSize": (1280, 720),
        "cdnUrl": "https://aka.doubaocdn.com/s/Ve84nX3tB6",
        "type": "background",
        "purpose": "深层区域背景/转场插画；倾倒高塔、巨链、破裂望星窗、下沉石阶",
        "prompt": (
            "精致16-bit像素艺术，16:9区域环境背景，俯视角Roguelike可平铺场景基调。渊顶废墟：倾倒高塔，巨大锁链，"
            "破裂望星窗，下沉石阶，深渊自下而上的压迫感；深蓝黑为主，零星余辉橙点。像素簇清晰，1280x720可读。"
            "不出现人物、不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_paladin",
        "category": "heroes",
        "id": "adv_paladin",
        "name_zh": "圣誓骑士",
        "sourceRel": "assets/art/heroes/advanced/adv_paladin.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_paladin.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/ipZWCGkVbP",
        "type": "portrait",
        "purpose": "剑卫进阶（余辉/光明）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。圣誓骑士Oathwarden Paladin（由剑卫进阶，余辉/光明方向）："
            "宽肩老兵，磨损蓝灰钢板甲升级为规整守誓板甲，肩甲与衣缘镶骨白色誓约饰边，筝形盾牌带一枚余辉暖橙誓约徽记，"
            "右手持带圣光包边的战锤，披褪色骨白披风；沉稳直立，骨白冷光边。装备轮廓清晰可映射俯视角。"
            "居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_berserker",
        "category": "heroes",
        "id": "adv_berserker",
        "name_zh": "荒血战狂",
        "sourceRel": "assets/art/heroes/advanced/adv_berserker.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_berserker.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/j07ImEUwHY",
        "type": "portrait",
        "purpose": "剑卫进阶（侵蚀边缘）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。荒血战狂War-Blood Berserker（由剑卫进阶，侵蚀边缘）："
            "壮硕旧甲武士，板甲开裂外露伤痕，锈红战痕沿甲面蔓延，暗紫灰侵蚀纹路沿甲缝与袖口爬上颈侧，"
            "双手各持一把崩口重斧，姿态前倾蓄势；战意狂烈但仍守轮廓。主色冷钢、锈骨、锈红，暗紫纹为侵蚀标记。"
            "装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_windwalker",
        "category": "heroes",
        "id": "adv_windwalker",
        "name_zh": "风行者",
        "sourceRel": "assets/art/heroes/advanced/adv_windwalker.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_windwalker.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/7bbG4XAtFs",
        "type": "portrait",
        "purpose": "游猎进阶（余辉/协作）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。风行者Windstrider（由游猎进阶，余辉/协作方向）："
            "瘦削矫捷斥候，苔绿兜帽斗篷改轻薄乘风款式，冷色皮甲，双手各握短刃、背斜反曲弓，箭袋满插羽箭，颈间飘窄围巾；"
            "身形轻快，眼神警觉，苔绿与冷灰主调。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_starfall",
        "category": "heroes",
        "id": "adv_starfall",
        "name_zh": "陨星弓手",
        "sourceRel": "assets/art/heroes/advanced/adv_starfall.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_starfall.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/OEzJ4T56ST",
        "type": "portrait",
        "purpose": "游猎进阶（余辉/执念）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，深蓝夜空暗背景。陨星弓手Starfall Archer（由游猎进阶，余辉/执念方向）："
            "兜帽弓手，夜蓝斗篷缀星点苔绿内衬，长弓雕旧林羽毛纹样，箭袋中插刻名羽箭，弓弦处一点旧林鸟鸣般的冷星微光；"
            "凝视远方，冷蓝灰与苔绿，零星暖橙火星。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_lunar_priest",
        "category": "heroes",
        "id": "adv_lunar_priest",
        "name_zh": "月轮祭司",
        "sourceRel": "assets/art/heroes/advanced/adv_lunar_priest.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_lunar_priest.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/BX74zkFQfe",
        "type": "portrait",
        "purpose": "符法师进阶（余辉/慈悲）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景带淡月雾。月轮祭司Lunar Priest（由符法师进阶，余辉/慈悲方向）："
            "纤瘦祭司，苍白蓝灰长袍配苔绿与骨白镶边，头戴素月环冠，手持悬月光灯笼的法杖，垂坠残页袋改为草药串；"
            "神情柔和安宁，苍白与苔绿主调，灯笼一点暖白月光。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "adv_abyssal_warlock",
        "category": "heroes",
        "id": "adv_abyssal_warlock",
        "name_zh": "渊触术士",
        "sourceRel": "assets/art/heroes/advanced/adv_abyssal_warlock.png",
        "runtimeRel": "assets/art/runtime/heroes/advanced/adv_abyssal_warlock.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/I6xmdM0vpc",
        "type": "portrait",
        "purpose": "符法师进阶（深渊/风险）选人/转职/营地肖像",
        "prompt": (
            "精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。渊触术士Abyssal Warlock（由符法师进阶，深渊/风险方向）："
            "纤长术士，深蓝灰长袍布满暗紫灰侵蚀纹路，袖口与指尖影子形状与本体不符，一手持蚀变黑书，另一手渗出暗紫影蚀触须；"
            "危险冷静，冷蓝灰压暗，暗紫为主侵蚀标记，胸口一点将熄余辉橙。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_skeleton_swordsman",
        "category": "enemies",
        "id": "enemy_skeleton_swordsman",
        "name_zh": "骷髅刀兵",
        "sourceRel": "assets/art/enemies/enemy_skeleton_swordsman.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_skeleton_swordsman.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/Q6CnwVbqe5",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。骷髅刀兵Skeletal Swordsman："
            "老旧骸骨士兵，碎裂旧甲片歪斜挂在肋骨上，褪色破布残片垂落，手中崩口短剑，骨面带湿青苔与锈迹；"
            "空洞眼窝一点冷蓝灰微光。主色锈骨、冷蓝灰、苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_putrid_archer",
        "category": "enemies",
        "id": "enemy_putrid_archer",
        "name_zh": "腐骨弓手",
        "sourceRel": "assets/art/enemies/enemy_putrid_archer.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_putrid_archer.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/GwM96gF9ht",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。腐骨弓手Putrid Archer："
            "枯瘦骸骨弓手，破兜帽，手持旧木反曲弓，箭袋里箭杆刻着旧名，骨指细长，姿态后移戒备；"
            "锈骨、冷蓝灰、苔绿调，眼窝冷灰微光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_bone_shieldguard",
        "category": "enemies",
        "id": "enemy_bone_shieldguard",
        "name_zh": "骨盾盾卫",
        "sourceRel": "assets/art/enemies/enemy_bone_shieldguard.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_bone_shieldguard.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/AnoviVmxYI",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗石墙背景。骨盾盾卫Bone Shield Guard："
            "高大骸骨盾卫，正面举一面开裂的旧骨木巨盾，盾面裂痕交错，旧盔凹陷，窄持短刀；"
            "骨架粗壮，锈骨与冷钢灰调，盾面一点锈红旧徽记。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_charger_brute",
        "category": "enemies",
        "id": "enemy_charger_brute",
        "name_zh": "冲锋獠兽",
        "sourceRel": "assets/art/enemies/enemy_charger_brute.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_charger_brute.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/XX34Q4gB5o",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，荒野暗背景。冲锋獠兽Charger Brute："
            "低伏蓄势的笨重兽形怪，厚皮下垂，肩背生短角，颈侧残留断缰绳与旧猎道绳结，四肢粗短有力，正面冲撞姿态；"
            "苔绿暗褐与锈骨调，眼神凶野。轮廓低伏宽大，可映射俯视角单位。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_burst_spore_bug",
        "category": "enemies",
        "id": "enemy_burst_spore_bug",
        "name_zh": "裂爆孢子虫",
        "sourceRel": "assets/art/enemies/enemy_burst_spore_bug.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_burst_spore_bug.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/e0JITzJUBm",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，苔绿暗洞背景。裂爆孢子虫Burst Spore Bug："
            "圆鼓肿胀的甲壳小虫，壳缝鼓出苔绿孢子囊，囊内透出零星余辉橙孢子光点，六条短肢收拢，腹部鼓胀即将爆裂；"
            "苔绿、暗褐、一点橙光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_proliferate_slime",
        "category": "enemies",
        "id": "enemy_proliferate_slime",
        "name_zh": "增殖泥",
        "sourceRel": "assets/art/enemies/enemy_proliferate_slime.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_proliferate_slime.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/5Pu1hlUvZr",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，黑水暗背景。增殖泥Proliferate Slime："
            "无定形半透明胶状泥怪，蠕动滴落，泥体内部浮出半张模糊人脸轮廓，周围溅出小泥滴；"
            "暗青蓝与苔绿半透明调，潮湿冷光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
    {
        "key": "enemy_priest_healer",
        "category": "enemies",
        "id": "enemy_priest_healer",
        "name_zh": "祷愈祭司",
        "sourceRel": "assets/art/enemies/enemy_priest_healer.png",
        "runtimeRel": "assets/art/runtime/enemies/enemy_priest_healer.png",
        "runtimeSize": (512, 512),
        "cdnUrl": "https://aka.doubaocdn.com/s/tVLTQx1nVt",
        "type": "portrait",
        "purpose": "普通怪独立立绘（图鉴/预告/UI头像）",
        "prompt": (
            "精致16-bit像素艺术，单个怪物角色立绘，方形构图，旧祭坛暗背景。祷愈祭司Hailing Priest："
            "裹破旧祭袍的瘦小身影，戴裂纹祈祷面具，双手捧一圈苔绿柔光治疗光环，木杖顶端悬环；"
            "自身脆弱，袍色苔绿与骨白旧布，光环柔和苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。"
        ),
    },
]

MODEL = "seedream_5.0_pro"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_runtime():
    entries = []
    for item in AI:
        src = os.path.join(ROOT, item["sourceRel"].replace("/", os.sep))
        dst = os.path.join(ROOT, item["runtimeRel"].replace("/", os.sep))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not os.path.exists(src):
            raise FileNotFoundError(src)
        with Image.open(src) as im:
            im = im.convert("RGBA" if item["type"] == "portrait" else "RGB")
            im = im.resize(item["runtimeSize"], Image.LANCZOS)
            im.save(dst, "PNG")
        entries.append(item)
    return entries


if __name__ == "__main__":
    ensure_runtime()
    print("runtime derivatives:", len(AI))

