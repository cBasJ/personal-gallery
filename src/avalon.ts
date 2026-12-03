import type { Project } from "./profile";
export const avalonZh: Project = {
 title: "阿瓦隆 · 联机发牌器", role: "全栈开发 / 游戏交互设计", period: "2026",
 summary: "将阿瓦隆隐藏身份桌游带到网页，支持 5–10 人房间、角色配置与线下聚会发牌，让玩家通过房间号进入同一局游戏。",
 impact: "围绕创建房间、加入房间与角色配置设计完整交互，复用微信小游戏的 Canvas 界面与视觉素材，并接入网页联机服务。",
 tags: ["JavaScript", "Canvas", "Node.js", "Cloudflare", "D1"], featured: true,
 link: { label: "开始体验", url: "/avalon/index.html" },
 caseStudy: {
 context: "阿瓦隆发牌器网页版，沿用微信小游戏的页面、交互、视觉素材和对局规则，以房间号连接玩家，服务线下聚会场景。玩家从创建房间、配置角色进入身份确认，再依次完成队长组队、全员投票与任务提交。任务结果推动阵营比分变化，好人完成三次任务后进入刺客行动，以刺杀梅林的结果决定最终胜负。界面将当前阶段、队伍成员、任务进度和操作反馈集中展示，让玩家在讨论之外快速完成每一步操作。",
 cover: { src: "/projects/avalon/home.png", alt: "阿瓦隆游戏首页实机截图" },
 contribution: ["设计创建与加入房间的完整流程", "实现人数选择、角色模式和规则配置交互", "将小游戏界面适配为可直接访问的网页入口"],
 features: ["支持 5–10 人房间", "基础、经典与自定义角色模式", "房间号加入和角色配置", "身份确认 → 队长组队 → 组队投票 → 任务提交 → 刺客行动的完整对局流程"],
 engineering: ["Canvas 绘制界面，适配桌面与移动端", "Node.js 联机服务，支持本地内存房间", "Cloudflare Pages Functions + D1 持久化部署"],
 architecture: ["Canvas 游戏客户端", "HTTP 房间接口", "Node.js / Cloudflare 服务端"],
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
export const avalonEn: Project = { ...avalonZh, title: "Avalon · Multiplayer Role Dealer", role: "Full-stack Development / Game Interaction Design", summary: "A browser companion for 5–10 player Avalon sessions, with room codes, role presets, and configurable rules.", impact: "Adapted a Canvas mini-game interface for the web and connected room creation, joining, and role configuration to multiplayer services.", link: { label: "Play Avalon", url: "/avalon/index.html" },
 caseStudy: {
 ...avalonZh.caseStudy!,
 context: "A web adaptation of the Avalon mini-game for in-person social deduction sessions. Players create or join a room, configure roles, privately check identities, propose teams, vote, and submit mission cards. Three successful missions lead to the assassination stage, where the assassin attempts to identify Merlin. The interface keeps the current phase, team, mission track, and available actions visible throughout the session.",
 contribution: ["Designed room creation, joining, and role configuration flows.", "Adapted the Canvas mini-game interface and assets for desktop and mobile browsers.", "Connected the web client to multiplayer room services."],
 features: ["Rooms for 5–10 players with room-code access.", "Basic, classic, and custom role presets.", "Identity reveal, team selection, voting, missions, and assassination."],
 engineering: ["Responsive Canvas rendering across desktop and mobile screens.", "Node.js room services with an in-memory local mode.", "Cloudflare Pages Functions and D1 for persistent deployment."],
 architecture: ["Canvas game client", "HTTP room API", "Node.js / Cloudflare backend"],
 cover: { src: "/projects/avalon/home.png", alt: "Avalon game home screen" },
 gallery: [
 ["home", "Home: create or join a room."], ["room", "Room setup: player count, role presets, and rules."],
 ["lobby", "Lobby: players join with individual avatars and ready up."], ["identity", "Identity reveal: privately check your role and alignment."], ["team", "Team selection: the captain proposes a mission team."],
 ["vote", "Team vote: approve or reject the proposed team."], ["mission", "Mission submission: secretly submit a mission card."],
 ["assassinate", "Assassination: select a target to determine the final outcome."],
 ].map(([name, caption]) => ({ src: `/projects/avalon/${name}.png`, alt: caption, caption }))
 }
};
