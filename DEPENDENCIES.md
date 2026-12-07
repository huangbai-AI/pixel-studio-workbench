# 运行依赖与技能

本机服务使用 Python 3.10+ 标准库，前端无需打包器。开发测试需要 Node.js 18+。

- `codex`：从 PATH 查找，使用本机已有登录；文字任务通过 Codex CLI 执行，封面通过 Codex 原生图片生成执行。需要当前账号具有相应模型与图片生成权限。
- `ego-browser`：运营账号读取需要本机 Ego 登录及 CLI。
- `lark-cli`：飞书同步需要本机安装和登录；从 PATH 或 `~/Documents/tools/lark-cli/lark-cli` 查找。

## 随附技能

服务优先读取本项目技能快照，不需要重新安装到全局目录。

| 功能 | 项目内路径 |
| --- | --- |
| 选题、大纲、脚本 | `runtime/skills/writer/SKILL.md` |
| 封面提示词及生成 | `runtime/cover-skill/SKILL.md` |
| 采样画面审片 | `runtime/skills/review/SKILL.md` |
| 素材提示词 | `runtime/skills/image/SKILL.md` |
| 剪辑方案 | `runtime/skills/edit/SKILL.md` |
| 账号数据分析 | `runtime/skills/sheet/SKILL.md` |
| 开发建议 | `runtime/skills/debug/SKILL.md` |
| 自建 Skill | `runtime/skill_library.py` 中的编写规则 |

技能文本作为生成规则进入任务；本服务不会任意执行技能中的附带脚本。外部 CLI、账号登录、任务记录和通知绑定不随安装包分发。

## 数据与通知

生成任务、图片、自建技能和服务凭据保存在 `runtime/data/`；项目草稿和批注保存在当前浏览器本地存储。源码仓库及完整分发包不包含这些个人数据。

本版使用独立通知配置目录，默认关闭豆包通知，避免复用原工作台的对话绑定。

`source/library-ui.js` 中的 Supabase 地址和 publishable key 是原选题库的公开客户端配置；原服务登录和权限控制仍生效。
