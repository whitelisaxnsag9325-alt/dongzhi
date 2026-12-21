"""
Subset STXINGKA.TTF (华文行楷) to a lightweight WOFF2 font for crisp, romantic calligraphy
on both desktop and mobile WeChat without downloading a 4 MB font file.
"""
from pathlib import Path
from fontTools.subset import main as subset_main

SRC_FONT = Path(r"C:\Windows\Fonts\STXINGKA.TTF")
OUT_WOFF2 = Path(__file__).resolve().parent.parent / "public" / "assets" / "CalligraphySC.woff2"
OUT_WOFF2.parent.mkdir(parents=True, exist_ok=True)

# High-frequency Winter Solstice & blessing vocabulary + common names/greetings + punctuation + ASCII
CHARS = (
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    " ,.!?~-—·:;'\"()[]{}@#%&*+/=<>^_|\\，。！？、；：“”‘’（）【】《》～·…"
    "冬至大如年人间小团圆岁岁常欢愉冬至安康快乐吉祥如意平安喜乐幸福美满温暖相伴岁寒有你长夜有灯"
    "轻触拆开雪夜重播运镜定制我的祝福链接一键复制已成功分享好友"
    "愿你在这个最长的黑夜里被温柔以待人间烟火色最抚凡人心"
    "春风十里不如与你相逢人间冬色千万重最喜又见雪落梅开"
    "天寒地冻注意保暖多穿衣吃汤圆饺子热气腾腾团圆美满"
    "愿所有美好如约而至岁岁常欢愉年年皆胜意万事顺遂无忧"
    "致亲爱的朋友家人宝贝妈妈爸爸姐姐妹妹哥哥弟弟老师同学"
    "小红明华丽芳伟强军杰磊洋勇艳敏静秀英娜平刚桂珍兰梅"
    "逢宝米猫喵星光月色灯火阑珊处人间值得余生请多指教"
    "一二三四五六七八九十百千万亿零两几多少大小高低长短"
    "春夏秋冬晨昏日暮昼夜朝夕日月星辰风云雨雪霜露雾霞虹"
    "山河湖海森林花草树木松梅竹兰菊荷桃李杏梨柳枫叶枝干"
    "红橙黄绿青蓝紫黑白灰金银粉暖冷冰清凉甜香醇厚柔软轻"
    "你我他她它们自己的和与及或在是有不这那就都也还又再"
    "很太最真好美妙佳善爱恋思念想望盼祈祝贺送给为向从到"
    "来去回走跑飞落升起开合开关亮暗明发光闪耀照映倾听看"
    "见闻知觉感心动情意语声笑哭乐欢喜甜梦醒睡眠安宁静谧"
    "永远一直一直常长久时刻分秒今天明天昨天今年明年往后"
    "生活日子时光岁月流年锦绣前程似锦未来可期心想事成"
    "健康顺心顺意好运连连财源广进学业有成工作顺利早睡"
    "别熬夜照顾好自己记得想我一起看雪喝奶茶吃火锅回家"
    "关闭返回确定取消输入主标题副标题署名预览生成专属"
    "点击屏幕自由拖拽旋转视角开启声音静音加载中请稍候"
)

unique_chars = "".join(sorted(set(CHARS)))
subset_main([
    str(SRC_FONT),
    f"--text={unique_chars}",
    "--flavor=woff2",
    f"--output-file={OUT_WOFF2}",
    "--layout-features=*",
    "--no-hinting",
])
print(f"[OK] Subset calligraphy font: {OUT_WOFF2} ({OUT_WOFF2.stat().st_size / 1024:.1f} KB, {len(unique_chars)} glyphs)")
