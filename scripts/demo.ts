import { db } from "../src/lib/db";
import { passwordHash } from "../src/lib/password";
import { digest } from "../src/lib/policy";
import { ingestBook, ingestChapter } from "../src/lib/publish";

const collection = [
  [
    "fog",
    "雾山行",
    "青崖",
    "仙侠",
    "群山深处有一座无人知晓的驿站。少年背起一封迟到了三百年的信，踏入了地图上消失的山河。",
    "迟来的信",
    "雾门",
    "山河入梦",
  ],
  [
    "city",
    "午夜来电",
    "灯下客",
    "悬疑",
    "每晚零点，停用已久的电话都会响起。电话那头的人，声称来自七天以后。",
    "未接来电",
    "回拨",
    "第七夜",
  ],
  [
    "cosmos",
    "星海回声",
    "林序",
    "科幻",
    "离开太阳系的第七十年，静默的深空探测器收到了一段来自故乡的钢琴曲。",
    "远航",
    "消失的坐标",
    "故乡的声音",
  ],
  [
    "shrine",
    "长安有雪",
    "沈照",
    "历史",
    "大雪封城，一幅残缺的上元灯图流入坊间。年轻的画师被卷入一场横跨两朝的密谋。",
    "旧画",
    "灯市",
    "城南雪",
  ],
  [
    "sea",
    "潮汐之间",
    "江晚",
    "都市",
    "一间海边的旧书店，两位多年未见的故人。那个没有告别的夏天，终于等来了一封回信。",
    "返乡",
    "潮汐表",
    "回信",
  ],
  [
    "dunes",
    "大漠孤城",
    "北庭",
    "武侠",
    "塞外商队只剩一匹白马归来，马鞍下藏着一柄折断的剑，以及一个早已死去的人的名字。",
    "白马",
    "折剑",
    "孤城",
  ],
  [
    "night",
    "昆仑旧事",
    "夜舟",
    "仙侠",
    "失落千年的观星台重新亮起，守山人的最后一位弟子决定逆着风雪，去找一个答案。",
    "观星",
    "风雪",
    "问道",
  ],
  [
    "forest",
    "林中手记",
    "岑野",
    "悬疑",
    "护林员翻开一本遗落在山中的笔记，每一页都写着明天将要发生的事。",
    "落叶",
    "预言",
    "归途",
  ],
  [
    "peaks",
    "山居岁月",
    "梁栖",
    "都市",
    "辞去城市里的工作，她在群山间修复一间老屋，也重新认识了儿时的自己。",
    "归来",
    "山居",
    "新邻",
  ],
  [
    "moon",
    "落日航线",
    "周屿",
    "科幻",
    "当白昼只剩下最后一小时，一群追逐太阳的人登上了环绕这个星球的末班飞艇。",
    "登艇",
    "逆风",
    "最后一小时",
  ],
  [
    "train",
    "青竹令",
    "顾川",
    "武侠",
    "初入江湖的小剑客，带着一枚无人敢接的青竹令，踏上寻找师门真相的旅途。",
    "入世",
    "江湖",
    "青竹",
  ],
];
const story = [
  `黄昏时，陆青在驿站门口捡到了一封信。
信封是用最平常的桑皮纸糊的，边角磨得起了毛，封口却压着一枚鲜红的火漆。刚下过雨，屋檐上的水滴在青石板上，周围湿漉漉的，唯独那封信是干的。
他弯腰拾起来，对着最后一点天光辨认上面的字。
“雾山北麓，白鹤驿。烦请当值驿卒亲启。”
陆青笑了起来。白鹤驿里只有他一个人，连那匹陪他走了六年山路的老马，也在上个月被牵去了县城。如果写信的人知道这些，大可不必如此郑重。
他把灯芯挑亮，拿起裁纸刀。刀尖刚触到火漆，院子里忽然传来一声清脆的铃响。
叮。
那是系在山门上的铜铃。按理说，只有从北边过来的旅客，才会拨动那根细细的丝线。可山北的路三十年前就已经断了。
陆青披上蓑衣，提灯走出门去。石阶尽处，浓雾漫过松梢，像潮水一般向山谷里退去。雾后是一条笔直的石道，路中央立着一块黑色的碑。
碑上的字他再熟悉不过。三岁那年，父亲曾握住他的小手，在沙盘上一笔一画地教他写过。
那是他的名字。
他下意识地摸了摸怀里的信，才发现纸上又浮出一行细小的墨字：
“天亮以前，别让灯灭了。”
山门后的脚步声渐渐近了。`,
  `雾里走出一个小姑娘，怀中抱着一只沾满泥水的木匣。
“我来取信。”她说。
陆青把灯举高了些。匣子一侧刻着驿站的旧印，另一侧刻着一只振翅的白鹤。
“从哪里来？”
“山那边。”她顺着长长的石阶回望，“从三百年前的白鹤驿来。”
灯花爆响。透过她身后的雾，他看见了另一个自己，正坐在一扇亮着灯的窗前。`,
  `直到晨钟响起，陆青才读懂了信上的最后一句话。
送信人不必走到路的尽头。他只需要在山门打开时，把那盏灯交给下一个人。
小姑娘接过灯，朝他挥了挥手。雾再一次升起来，石道和黑碑都消失了，山谷中只剩淅淅沥沥的雨声。
这一日的驿簿上，他写道：有客自远方来，信已送达。`,
];
async function main() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12)
    throw new Error("需要设置 ADMIN_PASSWORD");
  await db.user.upsert({
    where: { name: "admin" },
    create: {
      name: "admin",
      password: await passwordHash(password),
      admin: true,
    },
    update: {},
  });
  if (process.argv.includes("--admin-only")) return;
  for (const [
    i,
    [artwork, title, author, category, summary, ...chapters],
  ] of collection.entries()) {
    const { id, duplicate } = await ingestBook("demo", artwork, {
      title,
      author,
      category,
      summary,
      revision: 1,
    });
    if (duplicate) continue;
    await db.book.update({
      where: { id },
      data: { artwork, featured: 100 - i, mode: "AUTO" },
    });
    for (const [j, heading] of chapters.entries()) {
      const content =
        i === 0
          ? story[j]
          : [
              summary,
              `那一页纸上，只有两个字：“${heading}”。\n这是许多年来，第一次有人愿意说起这件事。`,
              `关于《${title}》的故事，暂时就写到这里。\n窗外亮起了第一盏灯，远方传来清晰的回声。`,
            ][j];
      await ingestChapter(id, j + 1, {
        title: heading,
        revision: 1,
        content,
        contentHash: digest(content),
        reviewStatus: "passed",
      });
    }
  }
  console.log("示例书库就绪");
}
main().finally(() => db.$disconnect());
