/* Selected real references cached for the local demo; contains no account credentials. */
window.StudioTopicDemoSeed=[
  {
    "id": "eb8afd1b-c826-4c66-a002-523d4715ffd0",
    "title": "PaintSwirl：混色匹配目标色并挑战评分",
    "url": "https://www.instagram.com/reel/DgbNeX1hWag/",
    "author": "playpaintswirl",
    "summary": "展示 PaintSwirl 调色小游戏：添加红、黄、蓝、白、黑颜料并搅拌，匹配目标颜色，最终显示各轮分数与当日总分。",
    "topic_suggestion": "我做了一个调色app，看看你能拿多高分。\n以及相关的直觉类小游戏，之前选题库有一条就是一个人挑战几关小游戏。\n关联参考（库内匹配）：Perceptle Day 2｜视觉感知小游戏挑战，https://www.instagram.com/reel/DfeUgzwxW7t/",
    "platform": "instagram",
    "platform_label": "Instagram",
    "original_month": "2026-12",
    "captured_at": "2026-12-03T03:08:11.333866+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  },
  {
    "id": "6415fe59-d370-4ac0-b798-081b79d52a1b",
    "title": "Magi-2 与 Seedance 2.5：三层分屏效果及费用对比",
    "url": "https://www.instagram.com/reel/DgQbQXSILVW/",
    "author": "neuro_ver / neurover.io",
    "summary": "原视频：上方放 Blender 粗模参考，中间与下方并列展示 Magi-2、Seedance 2.5 生成效果，并随画面标出费用。\n用户参考方向：后续要是出了什么便宜的模型可以参考这个开头效果",
    "topic_suggestion": "",
    "platform": "instagram",
    "platform_label": "Instagram",
    "original_month": "2026-12",
    "captured_at": "2026-12-03T03:00:43.747819+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  },
  {
    "id": "cffbd792-28ee-45d5-9bb8-3d5225782632",
    "title": "Artlist MCP + Claude：自动为视频设计音效",
    "url": "https://www.instagram.com/reel/DgF4z3whQe4/",
    "author": "rourke",
    "summary": "原视频：介绍通过 Artlist MCP 连接 Claude 为视频设计音效，开头以上方影视场景、下方讲解及多轨时间线展示效果。\n用户参考方向：后续要是做这种声音模型或者视频生成配音，可以参考他的开头效果，用比较复杂的影视场景，搭配上下分屏，做一个音轨动画，看上去很牛",
    "topic_suggestion": "",
    "platform": "instagram",
    "platform_label": "Instagram",
    "original_month": "2026-12",
    "captured_at": "2026-12-03T02:49:04.573097+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  },
  {
    "id": "6296b6db-51eb-4ca8-9cc3-697a350ba19a",
    "title": "AI自制《我爱我家》第二集，老傅深陷骗局",
    "url": "https://www.xiaohongshu.com/explore/6b0e42c10000000028035c57?xsec_token=ABBGS5ZMKzc-Q3v5i0DrEDmAuDk37M_M1m8kvb6jTnyHw%3D",
    "author": "吐嚎影院",
    "summary": "",
    "topic_suggestion": "",
    "platform": "xiaohongshu",
    "platform_label": "小红书",
    "original_month": "2026-12",
    "captured_at": "2026-12-02T07:44:56.09482+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  },
  {
    "id": "cab851ae-be2b-47d2-9232-b109761b04c4",
    "title": "30秒❗️教你拿捏AI人物活人感",
    "url": "https://www.xiaohongshu.com/explore/6b097f14000000002903f56e?xsec_token=ABxaagtlBLH_lypD-ZyQQgymphHS4aWRCdydwJehYvW2M%3D",
    "author": "阿旭Bryson",
    "summary": "",
    "topic_suggestion": "",
    "platform": "xiaohongshu",
    "platform_label": "小红书",
    "original_month": "2026-12",
    "captured_at": "2026-12-02T07:42:35.11929+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  },
  {
    "id": "e8a36a9c-38e6-4be7-bbdd-d15da35e64c3",
    "title": "ai翻车合集",
    "url": "https://www.xiaohongshu.com/explore/6b09721800000000160312c3?xsec_token=ABxaagtlBLH_lypD-ZyQQgynBl7B6t3FxmfI3DGiFoWEg%3D",
    "author": "绿豆菌",
    "summary": "",
    "topic_suggestion": "",
    "platform": "xiaohongshu",
    "platform_label": "小红书",
    "original_month": "2026-12",
    "captured_at": "2026-12-02T07:36:42.132747+00:00",
    "entry_type": "reference",
    "owner_id": "local-demo",
    "demo": true
  }
];

// Display names are independent of the original references used for writing.
(()=>{
 const shortTitles=['做一个调色小游戏','两个 AI 视频模型，谁更好？','让 AI 自动给视频配音效','用 AI 续拍《我爱我家》','让 AI 人物更像真人','AI 翻车名场面'];
 const byId=new Map(),byTitle=new Map();
 window.StudioTopicDemoSeed.forEach((r,i)=>{byId.set(r.id,shortTitles[i]);byTitle.set(r.title,shortTitles[i]);});
 window.StudioTopicTitle=r=>byId.get(r?.id)||byTitle.get(r?.title)||r?.display_title||r?.title||'未命名选题';
})();
