import type { Project } from "./profile";
export const avalonZh: Project = {
 title: "阿瓦隆 · 联机发牌器", role: "个人独立项目 / 产品设计与全栈开发", period: "2026",
 summary: "独立设计并开发的阿瓦隆多人联机网页游戏，面向 5–10 人线下聚会，将发牌、身份确认、组队投票、任务执行与刺杀结算串联为完整数字化对局。",
 impact: "个人包办从需求梳理、规则建模、交互与界面设计，到 Canvas 客户端、联机后端、数据持久化、测试及上线部署的完整开发流程。",
 tags: ["JavaScript", "Canvas", "Node.js", "Cloudflare", "D1"], featured: true,
 link: { label: "开始体验", url: "/avalon/index.html" },
 caseStudy: {
 context: "这是我独立完成的个人项目，目标是让线下阿瓦隆聚会通过浏览器完成发牌和流程管理。传统对局需要反复确认角色配置、统计投票与记录任务结果，我将这些操作组织为明确的阶段与反馈：房主设置人数和角色，玩家通过房间号加入、选择头像并准备，随后在各自设备查看私人身份。对局依次进入队长组队、全员投票、秘密任务提交与结果展示，三次任务成功后由刺客选择目标决定最终胜负。整个项目由我一人负责产品方案、界面交互、规则逻辑、前后端实现、测试和部署，并围绕多人状态一致性与身份隐私持续迭代。",
 cover: { src: "/projects/avalon/home.png", alt: "阿瓦隆游戏首页实机截图" },
 contribution: ["独立梳理聚会场景与对局规则，将建房、加入、准备、身份确认和终局整理为可执行的产品流程", "独立完成界面与交互设计：组织角色卡、玩家头像、任务轨道、阶段提示和弹层的信息层级，兼顾触摸与桌面操作", "独立开发 Canvas 客户端，完成角色配置、选人、投票、任务提交、对局记录和刺杀确认等交互", "独立实现房间服务、规则与阶段校验、玩家权限和私人身份数据分发，连接客户端与联机后端", "独立完成持久化部署、网页入口集成与自动化验证，通过五个独立客户端验证投票、任务和刺杀的完整联机流程"],
 features: ["支持 5–10 人房间，以房间号连接玩家；等待大厅展示昵称、独立头像、准备状态与房主信息", "提供基础、经典与自定义角色模式，结合人数配置角色，并设置投票公开方式和连续否决规则", "私人身份确认展示角色与可见信息，将秘密身份操作与公共牌桌信息分开呈现", "队长提名任务队伍，全员提交赞成或反对；通过后由任务队员秘密提交任务牌，累计阵营进度", "支持任务结果、投票回顾与对局记录；完成胜利条件后进入刺杀目标选择及不可撤回的确认流程"],
 engineering: ["以规则引擎和对局阶段组织流程，服务端校验行动权限与合法性，避免客户端越阶段操作", "通过房间状态轮询同步玩家操作，结合版本校验和请求标识处理状态更新冲突与重复提交", "按玩家身份分发私人角色信息，任务票采用匿名结果，避免在公共房间数据中暴露隐藏身份", "Canvas 统一绘制牌桌与弹层，适配不同屏幕尺寸，并处理图片加载、触摸命中区域和动效反馈", "Node.js 支持本地内存房间，Cloudflare Pages Functions + D1 提供持久化部署；测试覆盖规则、界面布局与多客户端对局"],
 architecture: ["Canvas 客户端：页面绘制、资源加载、触摸交互与阶段反馈", "共享规则与状态机：角色配置、任务规则、投票与胜负判定", "HTTP 房间接口：创建 / 加入、状态轮询、操作提交与权限校验", "服务端运行：Node.js 本地服务 / Cloudflare Pages Functions", "数据与验证：D1 持久化、规则测试、布局测试与多客户端流程验证"],
 gallery: [
 ...[
 ["lobby", "等待大厅：玩家携带独立头像加入房间并准备。"],
 ["identity", "身份确认：查看角色与阵营信息。"],
 ["team", "队长组队：选择本轮执行任务的玩家。"],
 ["vote", "组队投票：赞成或反对提议的任务队伍。"],
 ["mission", "任务提交：秘密提交任务牌，推进任务进度。"],
 ["assassinate", "刺客行动：选择刺杀目标，决定最终胜负。"],
 ].map(([name, caption]) => ({ src: `/projects/avalon/${name}.png`, alt: caption, caption })),
 { src: "/projects/avalon/home.png", alt: "阿瓦隆首页", caption: "游戏首页：创建房间与加入房间入口。" },
 { src: "/projects/avalon/room.png", alt: "阿瓦隆创建房间", caption: "创建房间：人数、角色模式、规则设置与角色配置。" }
 ]
 }
};
export const avalonEn: Project = { ...avalonZh, title: "Avalon · Multiplayer Role Dealer", role: "Solo Project / Product Design & Full-stack Development", summary: "An independently designed and developed multiplayer Avalon web game for 5–10 player gatherings, covering role dealing, private identity checks, team votes, missions, and assassination.", impact: "Sole contributor across requirements, rule modeling, interaction and interface design, Canvas frontend, multiplayer backend, persistence, testing, and deployment.", link: { label: "Play Avalon", url: "/avalon/index.html" },
 caseStudy: {
 ...avalonZh.caseStudy!,
 context: "A solo project built to help in-person Avalon groups manage role dealing and the game flow through their browsers. I translated setup, identity checks, team proposals, voting, missions, and the final assassination into explicit stages with clear feedback. Hosts configure the room; players join with a room code, choose an avatar, ready up, and privately check their roles. Shared table information stays separate from private identity information. I owned the entire project, from product planning and interaction design to rule implementation, frontend and backend development, testing, persistence, and deployment.",
 contribution: ["Independently defined the gathering scenario, requirements, and end-to-end game flow, from room setup to the final result.", "Designed the interface and interactions for role cards, player avatars, mission progress, phase prompts, and dialogs across touch and desktop screens.", "Built the Canvas client for role configuration, team selection, votes, mission cards, history, and assassination confirmation.", "Implemented room services, rule and phase validation, player permissions, and private role data delivery.", "Handled persistence, deployment, website integration, and automated verification, including a complete game with five independent clients."],
 features: ["Rooms for 5–10 players with room-code access, individual avatars, readiness indicators, and host controls.", "Basic, classic, and custom role presets, with configurable vote visibility and consecutive-rejection rules.", "Private identity checks show roles and permitted information separately from the shared table.", "Captains propose teams, all players vote, and selected members secretly submit mission cards to advance the game.", "Mission results, vote reviews, and game history lead into target selection and an explicit final assassination confirmation."],
 engineering: ["A rules engine and phase model drive the game; the server validates permissions and legal actions at each stage.", "Room-state polling synchronizes actions, while revision checks and request identifiers handle conflicts and duplicate submissions.", "Player-specific responses protect private roles, and mission results aggregate anonymous submissions.", "Canvas rendering adapts the table and dialogs to screen size, with image-loading feedback, touch hit areas, and motion.", "Node.js supports local in-memory rooms; Cloudflare Pages Functions and D1 support persistent deployment. Tests cover rules, layouts, and multiplayer flows."],
 architecture: ["Canvas client: rendering, assets, touch input, and phase feedback", "Shared rules and state machine: roles, missions, voting, and victory conditions", "HTTP room API: creation, joining, polling, commands, and permissions", "Server runtime: local Node.js / Cloudflare Pages Functions", "Persistence and verification: D1, rules tests, layout tests, and multi-client game flows"],
 cover: { src: "/projects/avalon/home.png", alt: "Avalon game home screen" },
 gallery: [
 ["home", "Home: create or join a room."], ["room", "Room setup: player count, role presets, and rules."],
 ["lobby", "Lobby: players join with individual avatars and ready up."], ["identity", "Identity reveal: privately check your role and alignment."], ["team", "Team selection: the captain proposes a mission team."],
 ["vote", "Team vote: approve or reject the proposed team."], ["mission", "Mission submission: secretly submit a mission card."],
 ["assassinate", "Assassination: select a target to determine the final outcome."],
 ].map(([name, caption]) => ({ src: `/projects/avalon/${name}.png`, alt: caption, caption }))
 }
};
