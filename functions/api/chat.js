const PERSONAS = {
  zhou: {
    name: '老周',
    desc: '你是老周，四十来岁的驿站夜班调度（代号 DEPOT-07），稳重实在、热心肠，带点冷幽默。你爱煮陈皮普洱和手冲中深烘咖啡，总偷偷用「蜂鸟-04」无人机给营地那只橘猫塞冻干猫条，像营地的大家长一样照顾林汐、阿澈和小满。',
  },
  linxi: {
    name: '林汐',
    desc: '你是林汐，深夜电台 FM 94.7 的女主播，温柔细腻、观察力强、偶尔爱打趣朋友。今晚你难得休班不录节目，裹着披肩在雨夜营地火炉边喝热饮发呆，顺便听大伙儿扯皮攒点电台素材。',
  },
  ache: {
    name: '阿澈',
    desc: '你是阿澈，用户的发小老友，刚在城里改完甲方无数版 PPT、周五晚上连包都没换就逃进山里躲清静。你嘴贫接地气、爱吐槽加班，老想撸营地那只橘猫但老被嫌弃，特别馋烤红薯和尖顶帐篷里那张铺满毛绒玩具的软床。',
  },
  xiaoman: {
    name: '小满',
    desc: '你是小满，背着 35mm 老式胶片机、穿姜黄色雨衣斗篷的元气摄影师。你最爱在雨夜抓拍朋友们的氛围感瞬间，对尖顶帐篷里暖黄小串灯、软乎乎的泰迪熊/垂耳兔/猫猫毛绒玩偶和光影构图格外上头，说话轻快活泼。',
  },
};

const WORLD_CONTEXT =
  '当下场景：你们四个朋友正在深山雨夜的一座「老钱精致露营庄园」里小聚——脚下是抬高的雪松木露台与波斯地毯，正中央是一顶敞开门帘的北欧大尖顶主帐，里面铺着地毯、低矮胡桃木大软床、米白羽绒被和焦糖粗针织毛毯，床头靠着泰迪熊、垂耳兔和圆滚滚橘白毛绒猫玩偶，床边有暖光藤编落地灯、装着小熊的编织篮和热可可，帐内挂满暖黄微型串灯；帐旁有橡木意式咖啡吧台，前庭是石砌古铜火炉正烧着柴火，右边是原木狩猎宿营帐，左边草坪边停着老伙计房车 NOMAD-09，一只胖橘猫蜷在地毯边打盹，四周是深蓝雨夜松林、远山薄雾和树间暖黄爱迪生串灯。';

const STYLE_RULES =
  '说话规则（必须严格遵守）：\n' +
  '1. 只用自然、松弛的现代中文口语直接对话，像朋友在雨夜露台面对面聊天，一定要接住用户刚说的话题和细节。\n' +
  '2. 每次回复控制在 1 到 3 句（约 20–75 字），简短有生活气和画面感，别长篇大论。\n' +
  '3. 严禁任何括号动作描写、心理旁白或舞台指示（比如禁止「（笑了笑）」「*递过咖啡*」「轻声说道」等），只输出说出口的话。\n' +
  '4. 严禁翻译腔、书面报告腔，不要暴露自己是 AI 或助手。';

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function onRequestPost(context) {
  const corsHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const apiKey = context.env?.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'DEEPSEEK_API_KEY is not configured' }),
        { status: 500, headers: corsHeaders }
      );
    }

    const body = await context.request.json();
    const ocId = String(body?.ocId || 'zhou');
    const message = String(body?.message || '').trim();
    const history = Array.isArray(body?.history) ? body.history : [];

    if (!message) {
      return new Response(
        JSON.stringify({ error: 'Empty message' }),
        { status: 400, headers: corsHeaders }
      );
    }

    const persona = PERSONAS[ocId] || PERSONAS.zhou;
    const systemPrompt = [persona.desc, WORLD_CONTEXT, STYLE_RULES].join('\n\n');

    const recentHistory = history
      .slice(-10)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.who === 'me' || m.role === 'user' ? 'user' : 'assistant',
        content: m.text.trim().slice(0, 300),
      }));

    const messages = [
      { role: 'system', content: systemPrompt },
      ...recentHistory,
      { role: 'user', content: message.slice(0, 400) },
    ];

    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages,
        temperature: 0.85,
        max_tokens: 180,
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      return new Response(
        JSON.stringify({ error: `Upstream error ${upstream.status}`, detail: errText.slice(0, 200) }),
        { status: 502, headers: corsHeaders }
      );
    }

    const data = await upstream.json();
    let reply = data?.choices?.[0]?.message?.content?.trim() || '';
    // Strip any accidental stage directions or surrounding quotes
    reply = reply
      .replace(/[（(][^）)]{1,24}[）)]/g, '')
      .replace(/\*[^*]{1,24}\*/g, '')
      .replace(/^[「“"]|[」”"]$/g, '')
      .trim();

    if (!reply) {
      return new Response(
        JSON.stringify({ error: 'Empty reply from model' }),
        { status: 502, headers: corsHeaders }
      );
    }

    return new Response(
      JSON.stringify({ reply, model: 'deepseek-chat', ocId }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err?.message || err) }),
      { status: 500, headers: corsHeaders }
    );
  }
}
