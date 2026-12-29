// Natural spoken Chinese banter for the 4 original OCs in Doki Deck Card 2 (雨夜营地)
// Rule: 100% spoken everyday Chinese banter — zero stage directions, zero scene narration, zero translationese.

export const OC_PROFILES = {
  zhou: {
    id: 'zhou',
    name: '老周',
    role: '驿站夜班调度',
    tag: 'DEPOT-07',
    sprite: './assets/oc/zhou.png',
    height: 1.78,
    accent: '#8a9a6b',
    greeting: '来啦？往火边挪挪，刚烧开的热茶，搪瓷杯还有多余的。',
    quickReplies: ['今晚山里雨会停吗', '又往无人机里塞猫条了？', '帮我留块烤红薯'],
  },
  linxi: {
    id: 'linxi',
    name: '林汐',
    role: '深夜电台主播',
    tag: 'FM 94.7',
    sprite: './assets/oc/linxi.png',
    height: 1.66,
    accent: '#d9b98c',
    greeting: '今晚休班不录节目，就想蹭你们的火堆发会儿呆。',
    quickReplies: ['今天放的歌真好听', '不录节目习惯吗', '手里的热饮还有吗'],
  },
  ache: {
    id: 'ache',
    name: '阿澈',
    role: '逃班发小',
    tag: 'MSG · 老友',
    sprite: './assets/oc/ache.png',
    height: 1.75,
    accent: '#7892ad',
    greeting: '周五晚上八点改完最后一版PPT，我连包都没换就杀进山里了。',
    quickReplies: ['又被甲方折磨了？', '橘猫今天理你了吗', '靴子踩进水坑了吧'],
  },
  xiaoman: {
    id: 'xiaoman',
    name: '小满',
    role: '胶片摄影师',
    tag: '35MM',
    sprite: './assets/oc/xiaoman.png',
    height: 1.60,
    accent: '#e0a938',
    greeting: '别动别动！你背后那盏房车串灯刚好落在肩上，等我按一张！',
    quickReplies: ['别把我拍出双下巴', '这卷胶片还剩几张', '雨夜拍胶片不糊吗'],
  },
};

// 28 multi-turn 2-person and 3-person banter scripts
export const GROUP_BANTERS = [
  {
    cast: ['zhou', 'ache'],
    lines: [
      { who: 'ache', text: '老周，咱那红薯是不是烤焦了，我闻着一股碳味。' },
      { who: 'zhou', text: '焦的才是皮，里头流蜜呢，你急啥。' },
      { who: 'ache', text: '行行行，等会儿掰开要是不甜我可蹭你两包猫条。' },
    ],
  },
  {
    cast: ['xiaoman', 'ache'],
    lines: [
      { who: 'xiaoman', text: '阿澈你下巴收一下，我抓张侧脸。' },
      { who: 'ache', text: '大姐求你了，别拿胶片拍我双下巴，洗出来退不了货的。' },
      { who: 'xiaoman', text: '放心，火光这么暗，双下巴自动糊成氛围感。' },
    ],
  },
  {
    cast: ['zhou', 'linxi'],
    lines: [
      { who: 'linxi', text: '老周，你上次托无人机塞的那包冻干猫条，房车里那位十分钟就炫完了。' },
      { who: 'zhou', text: '我就说嘛，它听见蜂鸟-04螺旋桨声耳朵都竖起来。' },
      { who: 'linxi', text: '现在只要下雨，它就蹲门廊台阶底下死活不肯淋湿爪子。' },
    ],
  },
  {
    cast: ['ache', 'linxi', 'xiaoman'],
    lines: [
      { who: 'ache', text: '林汐，你明天电台播啥？能不能点一首适合周六睡懒觉的。' },
      { who: 'linxi', text: '行啊，那我开头就念“松林营地一位刚改完PPT的匿名听众来信”。' },
      { who: 'xiaoman', text: '哈哈哈哈阿澈你直接社死在全山谷了。' },
    ],
  },
  {
    cast: ['zhou', 'xiaoman'],
    lines: [
      { who: 'zhou', text: '小满你斗篷帽檐都滴水了，相机别淋潮了。' },
      { who: 'xiaoman', text: '没事儿，这老胶片机比我抗造，淋点细雨出片更有味道。' },
      { who: 'zhou', text: '嘴硬，等会儿镜头起雾可别找我借吹风机。' },
    ],
  },
  {
    cast: ['ache', 'zhou'],
    lines: [
      { who: 'ache', text: '我说老周，你驿站今晚真没人找你？' },
      { who: 'zhou', text: '对讲机挂胸口呢，真有单子蜂鸟-04先滴滴响，跑不了。' },
      { who: 'ache', text: '羡慕死我了，我要是能带着对讲机烤火上班，我也辞职进山。' },
    ],
  },
  {
    cast: ['linxi', 'xiaoman'],
    lines: [
      { who: 'xiaoman', text: '林汐姐你这披肩跟火光太搭了，借我当个前景呗。' },
      { who: 'linxi', text: '可以呀，不过洗出来记得给我留一张夹在电台台本里。' },
      { who: 'xiaoman', text: '成交！回头加洗两张，另一张贴房车冰箱上。' },
    ],
  },
  {
    cast: ['ache', 'linxi'],
    lines: [
      { who: 'ache', text: '房车里那只橘猫刚才看了我一眼，又把脑袋埋回尾巴里了。' },
      { who: 'linxi', text: '它那是嫌你裤脚带雨水，怕溅到它毛上。' },
      { who: 'ache', text: '合着我大老远从城里买罐头来，地位还不如一块干毛毯。' },
    ],
  },
  {
    cast: ['zhou', 'linxi', 'ache'],
    lines: [
      { who: 'zhou', text: '壶里水响了，谁要续杯？这批中深烘豆子蛮香。' },
      { who: 'linxi', text: '我要半杯就行，太浓了今晚回去睡不着。' },
      { who: 'ache', text: '给我满上！反正明天周末，我就打算在这儿熬到天亮。' },
    ],
  },
  {
    cast: ['xiaoman', 'zhou'],
    lines: [
      { who: 'xiaoman', text: '老周你那杯子里到底泡的茶还是黑咖啊，冒烟冒半天了。' },
      { who: 'zhou', text: '陈皮普洱，夜班老伙计了，喝完胃里踏实。' },
      { who: 'xiaoman', text: '那给我匀一口呗，我手冻得快按不动快门了。' },
    ],
  },
  {
    cast: ['ache', 'xiaoman'],
    lines: [
      { who: 'ache', text: '你这姜黄斗篷在黑松林里简直自带反光条，走丢了三公里外都能看见。' },
      { who: 'xiaoman', text: '那叫高饱和度主视觉！你们仨穿得跟树干似的，全靠我提亮画面。' },
    ],
  },
  {
    cast: ['linxi', 'zhou'],
    lines: [
      { who: 'linxi', text: '木桌上那台老收音机调得真准，雨这么大居然一点杂音都没有。' },
      { who: 'zhou', text: '天线我给架到天幕铁杆上了，山谷里信号比城里地下车库稳多了。' },
    ],
  },
  {
    cast: ['ache', 'zhou', 'xiaoman'],
    lines: [
      { who: 'ache', text: '你们说，要是今晚雨一直不停，明早路会不会滑？' },
      { who: 'zhou', text: '松林土路铺了碎石，慢点开没事，大不了再蹭一顿早饭。' },
      { who: 'xiaoman', text: '求之不得！雨后清晨林子里起雾，拍胶片绝了。' },
    ],
  },
  {
    cast: ['linxi', 'ache'],
    lines: [
      { who: 'linxi', text: '你这周加班到几点呀，黑眼圈火光都盖不住了。' },
      { who: 'ache', text: '别提了，昨晚十一点半产品经理说“再微调一版”，我差点把鼠标嚼了。' },
      { who: 'linxi', text: '那今晚手机就扔房车里吧，谁发消息都明天再看。' },
    ],
  },
  {
    cast: ['xiaoman', 'linxi'],
    lines: [
      { who: 'xiaoman', text: '林汐姐，你戴耳机听雨和直接听雨，哪个更助眠？' },
      { who: 'linxi', text: '直接听吧，耳机里的雨太整齐了，真雨打在房车顶棚上才有轻有重。' },
    ],
  },
  {
    cast: ['zhou', 'ache'],
    lines: [
      { who: 'zhou', text: '对了，驿站刚到一批新口味自热牛腩，回头走的时候带两盒。' },
      { who: 'ache', text: '真的假的？上次那个番茄肥牛我回城里想了一礼拜！' },
      { who: 'zhou', text: '管够，不过得帮我把门口那捆干柴搬到天幕底下。' },
    ],
  },
  {
    cast: ['xiaoman', 'ache'],
    lines: [
      { who: 'xiaoman', text: '诶你鞋带散了，别一脚踩进水洼里甩我一身泥。' },
      { who: 'ache', text: '哎哟谢了，刚才光顾着躲雨，完全没注意。' },
    ],
  },
  {
    cast: ['linxi', 'zhou', 'xiaoman'],
    lines: [
      { who: 'linxi', text: '这串门廊暖灯一亮，NOMAD-09 看着像林子里停着的一节小火车。' },
      { who: 'xiaoman', text: '对对对！等会儿我退到松林边拍个大远景，肯定像电影剧照。' },
      { who: 'zhou', text: '别退太远啊，林子边上草深，当心滑一跤。' },
    ],
  },
  {
    cast: ['ache', 'linxi'],
    lines: [
      { who: 'ache', text: '说真的，平时在城里下大雨就觉得烦，怎么到了这儿听雨反倒不想走了。' },
      { who: 'linxi', text: '因为在这儿不用赶地铁，也不用担心裤脚湿了进办公室难受呀。' },
    ],
  },
  {
    cast: ['zhou', 'xiaoman'],
    lines: [
      { who: 'zhou', text: '小满，你这卷胶片拍了几天了？' },
      { who: 'xiaoman', text: '从山脚拍上来剩最后五张，刚好留给今晚的篝火和橘猫。' },
      { who: 'zhou', text: '那别浪费在我这张老脸上，多给猫拍两张。' },
    ],
  },
  {
    cast: ['ache', 'zhou'],
    lines: [
      { who: 'ache', text: '老周，火堆里刚才啪一声崩出好大一颗火星，吓我一跳。' },
      { who: 'zhou', text: '松木油多，烧着就是爱响，越响越暖和。' },
    ],
  },
  {
    cast: ['linxi', 'xiaoman'],
    lines: [
      { who: 'linxi', text: '你背包里是不是还揣着橘子？我闻到皮的香味了。' },
      { who: 'xiaoman', text: '鼻子真灵！来来来分你一半，刚在火边烤热乎了。' },
    ],
  },
  {
    cast: ['ache', 'xiaoman', 'linxi'],
    lines: [
      { who: 'ache', text: '咱四个凑一块儿，居然没人低头刷手机，放城里简直是奇迹。' },
      { who: 'xiaoman', text: '因为山里信号时好时坏，刷半天转圈圈不如看火苗。' },
      { who: 'linxi', text: '这样挺好，难得耳朵清静一晚上。' },
    ],
  },
  {
    cast: ['zhou', 'linxi'],
    lines: [
      { who: 'zhou', text: '山风转小了，估摸下半夜雨能歇一会儿。' },
      { who: 'linxi', text: '要是云散开一点，说不定临睡前还能看见两颗星星。' },
    ],
  },
  {
    cast: ['ache', 'xiaoman'],
    lines: [
      { who: 'ache', text: '小满，刚才你快门一闪，我还以为林子里打雷了。' },
      { who: 'xiaoman', text: '那是老相机的机械闪灯好不好，小声点别把门廊下那只橘猫吵醒了。' },
    ],
  },
  {
    cast: ['zhou', 'ache'],
    lines: [
      { who: 'zhou', text: '你帆布包拉链没拉严实，淋进去潮气明天衣服都得发凉。' },
      { who: 'ache', text: '哎呀多亏你提醒，里头还塞着我的备用袜子呢。' },
    ],
  },
  {
    cast: ['linxi', 'zhou'],
    lines: [
      { who: 'linxi', text: '老周，下回进山补货的时候，能顺手帮我带盒姜茶包不？' },
      { who: 'zhou', text: '小事一桩，明早让蜂鸟-04顺路捎过来。' },
    ],
  },
  {
    cast: ['xiaoman', 'ache', 'zhou'],
    lines: [
      { who: 'xiaoman', text: '等下谁帮我举一下手电，我想拍张雨滴落在水洼里的特写。' },
      { who: 'ache', text: '我来我来，但说好拍完得给我P瘦三斤。' },
      { who: 'zhou', text: '胶片怎么P，你俩别折腾了，先趁热把红薯分了吧。' },
    ],
  },
];

// 24 solo mutters when an OC wanders on their own
export const SOLO_MUTTERS = {
  zhou: [
    '这壶水滚得正好，再焖两分钟茶叶就出味了。',
    '松木烧着就是香，比驿站电暖气舒服。',
    '蜂鸟-04今晚歇得踏实，没单子就是好天气。',
    '看这云层，下半夜雨应该能小点。',
    '房车门廊这排暖灯装得真不赖，隔老远就认得出。',
    '明天得把天幕边角再拉紧两扣，免得积水。',
  ],
  linxi: [
    '雨点打在天幕上的声音，比白噪音素材真实多了。',
    '这首曲子的鼓点好轻，刚好跟雨声合拍。',
    '手里这杯热饮温度刚刚好，暖手又不烫嘴。',
    '橘猫睡得可真香，连雷都不怕的样子。',
    '下期《松林夜班车》，就把今晚这阵松风录进去吧。',
    '发会儿呆真好，什么都不用赶。',
  ],
  ache: [
    '妈呀，终于不用听钉钉提示音了，感觉活过来了。',
    '这火烤得裤腿热乎乎的，完全不想挪窝。',
    '水洼里倒映着房车灯光，看着还真有点惬意。',
    '明天睡到自然醒，谁爱改PPT谁改去吧。',
    '橘猫这睡姿，圆得像个刚出炉的大面包。',
    '闻着烤红薯味，我肚子又不争气地叫了。',
  ],
  xiaoman: [
    '哇，火光打在湿松针上反光绝了，记一下参数。',
    '这角度刚好把房车和篝火框一块儿，完美。',
    '快门声混在雨声里，听着莫名解压。',
    '毛线帽戴久了耳朵热乎乎的，真不想摘。',
    '水洼里的暖光波纹太好看了，再抓一张！',
    '要是明早起晨雾，我肯定第一个爬起来拍。',
  ],
};

// Context-aware interactive responses when the player talks to an OC
export function generateOcReply(ocId, userText) {
  const t = (userText || '').trim();
  const pools = {
    zhou: [
      { keys: ['雨', '天气', '停', '冷'], replies: ['按这山风走向，后半夜雨能收一收。冷的话往火边坐，我再去添两根干松柴。', '山里雨来得急去得也快，别着凉了，喝口热茶顶一顶。'] },
      { keys: ['猫', '猫条', '橘猫'], replies: ['哈哈被你发现了，每次蜂鸟-04起飞前我都顺手塞一包，那小家伙鼻子灵得很。', '咱家橘猫精明着呢，干爽的门廊绝不离开半步，馋嘴倒是第一名。'] },
      { keys: ['吃', '红薯', '饿', '饭', '茶', '咖啡'], replies: ['红薯外皮刚好起焦，里头软乎着呢，等两分钟我用铁钳给你夹出来。', '桌上有刚煮好的手冲，我杯里是陈皮普洱，想喝哪种自己倒，别客气。'] },
      { keys: ['车', '房车', '门廊'], replies: ['你这台 NOMAD-09 停在这片林子边太稳了，暖灯一开，整个营地都踏实。'] },
      { keys: [], replies: ['哈哈，难得大家凑在一块儿烤火，啥也不用想，慢慢耗着就行。', '今晚驿站清闲，我就在这儿陪你们守到火灭。', '松林里夜深才最舒服，听着火堆噼啪响，比啥都解压。'] },
    ],
    linxi: [
      { keys: ['歌', '音乐', '曲', '电台', '节目', '听'], replies: ['这首 Cold & Rainy 我也很喜欢，放慢节奏听雨最配了。明天节目里也放一遍吧。', '平时总在直播间对着话筒说话，今晚能跟大家一起听真雨声，觉得特别放松。'] },
      { keys: ['喝', '热饮', '咖啡', '茶', '暖'], replies: ['还有半壶热的呢，我刚在天幕木桌上温着，加了一点肉桂粉，闻着很暖。', '冷的话可以捧着杯子捂捂手，雨夜就该喝点热乎的。'] },
      { keys: ['猫', '橘猫'], replies: ['刚才我蹲门廊边看它，它呼噜声比雨声还响，估计正在做吃罐头的美梦。'] },
      { keys: ['累', '忙', '发呆', '休息'], replies: ['累了就什么都别说，坐在这儿看火星往上飘，发呆也是正经事呀。'] },
      { keys: [], replies: ['嗯，我在听呢。今晚时间过得很慢，聊什么都可以。', '雨夜里的篝火总让人想说点平时不怎么提的闲话，挺好的。', '你看房车窗里透出来的光，跟电台控制台一样让人安心。'] },
    ],
    ache: [
      { keys: ['加班', '甲方', 'PPT', '班', '工作', '累'], replies: ['别提了！周五下班前十分钟说要改需求，我火速收包跑路，现在连手机都开飞行模式了。', '城里写字楼的冷白灯看久了真抑郁，还是咱营地这暖光看着像活人待的地方。'] },
      { keys: ['猫', '橘猫', '胖'], replies: ['它今天赏了我半秒眼神，然后翻了个身把肚皮藏起来了，绝了，铁定又重了二两。', '我专门带了金枪鱼罐头来贿赂它，结果人家只认老周的冻干猫条。'] },
      { keys: ['水', '鞋', '雨', '泥', '湿'], replies: ['刚下车就踩了一脚水坑，好在鞋底厚没进水，现在赶紧在火边烘一烘。', '这雨下得跟给营地开了加湿器似的，空气里全是松针味，比城里好闻一万倍。'] },
      { keys: ['吃', '红薯', '饿', '喝'], replies: ['我已经盯上老周那颗最大的烤红薯了，咱俩一人一半？'] },
      { keys: [], replies: ['说真的，下次周末我还来蹭火，你可别嫌我话多哈哈。', '这地方太上头了，感觉坐一晚上就能把这一周的班味儿全烤干。', '要不咱们待会儿把收音机声音开大点，听着歌再烤会儿？'] },
    ],
    xiaoman: [
      { keys: ['拍', '照', '双下巴', '胶片', '相机', '糊'], replies: ['哈哈放心啦！我用的 800 度高感胶片，火光一打全都是电影颗粒感，绝对帅气不显胖！', '这卷还剩四张，本来想留着拍晨雾，但今晚大家围炉的样子太好看了，忍不住多按两下。'] },
      { keys: ['雨', '湿', '冷', '斗篷'], replies: ['姜黄斗篷防雨一流！就是帽子有点大，一转头老挡视线，哈哈。', '雨夜反光才是摄影师的宝藏，你看地上那几滩水洼，像嵌了碎金子一样。'] },
      { keys: ['猫', '橘猫'], replies: ['我刚才趴在门廊边偷拍了橘猫两张，它耳朵抖了一下居然没醒，模特素养满分！'] },
      { keys: [], replies: ['哇你刚才转头那个角度超棒，等洗出来我第一时间发你！', '我就喜欢这种大家各聊各的、火苗咔嚓响的感觉，特别真实。', '要是这台房车能开去雪山，记得一定叫上我当随行摄影师！'] },
    ],
  };

  const list = pools[ocId] || pools.zhou;
  for (const bucket of list) {
    if (bucket.keys.length > 0 && bucket.keys.some((k) => t.includes(k))) {
      return bucket.replies[Math.floor(Math.random() * bucket.replies.length)];
    }
  }
  const fallback = list[list.length - 1].replies;
  return fallback[Math.floor(Math.random() * fallback.length)];
}
