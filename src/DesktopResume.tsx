import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Download } from "lucide-react";
import CoquetteDesktopPortfolio, {
  type DesktopFolder,
  type DesktopProject,
} from "./components/CoquetteDesktopPortfolio";
import { contentByLanguage, type Language } from "./i18n";
import type { Project } from "./profile";
import { canSpeculateImages, preloadResumeImage, resumeImage } from "./resumeImages";
import "./desktop-resume.css";

function toDesktopProject(project: Project, index: number, language: Language): DesktopProject {
  const study = project.caseStudy;
  const zh = language === "zh";
  const sections = [
    { title: zh ? "项目背景与成果" : "Context and outcomes", items: [study?.context, project.impact].filter((item): item is string => Boolean(item)) },
    { title: zh ? "我的贡献" : "My contributions", items: study?.contribution ?? [] },
    { title: zh ? "核心功能" : "Core features", items: study?.features ?? [] },
    { title: zh ? "工程实现" : "Engineering", items: study?.engineering ?? [] },
    { title: zh ? "技术架构" : "Architecture", items: study?.architecture ?? [] },
  ].filter((section) => section.items.length > 0);
  return {
    id: `project-${index}`,
    name: project.title,
    year: project.period,
    role: project.role,
    description: project.summary,
    tags: project.tags,
    url: project.link?.url,
    linkLabel: project.link?.label,
    cover: study?.cover ?? study?.gallery[0],
    sections,
    gallery: study?.gallery,
  };
}

export default function DesktopResume() {
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem("portfolio-language") === "en" ? "en" : "zh",
  );
  const zh = language === "zh";
  const { profile, projects, experiences, education, skillGroups, ui } = contentByLanguage[language];
  const easterEgg = useRef({ count: 0, last: 0 });

  function openEasterEgg(event: MouseEvent<HTMLButtonElement>) {
    const now = performance.now();
    const previous = easterEgg.current;
    const count = now - previous.last <= 900 ? previous.count + 1 : 1;
    easterEgg.current = { count: count === 3 ? 0 : count, last: now };
    if (count === 3) {
      window.location.assign("/avalon/index.html");
      return;
    }
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      event.currentTarget.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-2px)" }, { transform: "translateX(2px)" }, { transform: "translateX(0)" }],
        { duration: 180, easing: "ease-out" },
      );
    }
  }

  function ignoreHeldKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  }

  useEffect(() => {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    document.title = zh ? "张人予 · 作品集" : "Renyu Zhang · Portfolio";
    localStorage.setItem("portfolio-language", language);
  }, [language, zh]);

  useEffect(() => {
    if (!canSpeculateImages()) return;
    const warmImages = () => {
      const content = contentByLanguage[language];
      preloadResumeImage(content.profile.photoUrl, "portrait");
      for (const project of content.projects.slice(0, 3)) {
        const cover = project.caseStudy?.cover ?? project.caseStudy?.gallery[0];
        if (cover) preloadResumeImage(cover.src, "gallery");
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      const task = window.requestIdleCallback(warmImages);
      return () => window.cancelIdleCallback(task);
    }
    const task = window.setTimeout(warmImages, 600);
    return () => window.clearTimeout(task);
  }, [language]);

  const work = projects.map((project, index) => toDesktopProject(project, index, language));
  const design = work.filter((project) => /^GameRun\b/i.test(project.name));
  const operations = work.filter((project) => /^Jardin d['’]Asie\b/i.test(project.name));
  const games = work.filter((project) => !design.includes(project) && !operations.includes(project));
  const folders: DesktopFolder[] = [
    { id: "games", label: zh ? "游戏开发" : "Game development", style: "blue", x: 21, y: 59, projects: games },
    { id: "design", label: zh ? "产品设计" : "Product design", style: "black", x: 80, y: 27, projects: design },
    { id: "operations", label: zh ? "数据与运营" : "Data & operations", style: "gray", x: 84, y: 53, projects: operations },
  ];
  const name = zh ? profile.name : profile.englishName;
  const biography = (
    <>
      <section className="resume-history">
        <h3>{zh ? "工作经历" : "Experience"}</h3>
        {experiences.map((experience) => (
          <article key={experience.company + experience.period}>
            <h4>{experience.title} · {experience.company}</h4>
            <p className="cdp-muted">{experience.period}</p>
            <p>{experience.summary}</p>
            <ul>{experience.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </section>
      <section className="resume-history">
        <h3>{zh ? "教育背景" : "Education"}</h3>
        {education.map((item) => (
          <article key={item.school}>
            <h4>{item.school}</h4>
            <p>{item.degree} · {item.period}</p>
            <ul>{item.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul>
          </article>
        ))}
      </section>
    </>
  );

  return (
    <main className="resume-desktop">
      <header className="resume-menubar">
        <div className="resume-brand">
          <a className="resume-monogram" href="./" aria-label={ui.brandHome}>{profile.initials}</a>
          <button className="resume-name-trigger" type="button" onClick={openEasterEgg} onKeyDown={ignoreHeldKey}>{name}</button>
        </div>
        <div className="resume-menu-actions">
          <button type="button" className="resume-language" onClick={() => setLanguage(zh ? "en" : "zh")} lang={zh ? "en" : "zh-CN"}>
            {zh ? "EN" : "中文"}
          </button>
          <a className="resume-download" href={profile.resumeUrl} download>
            <Download size={15} aria-hidden="true" />
            <span>{ui.downloadResume}</span>
          </a>
        </div>
      </header>
      <CoquetteDesktopPortfolio
        name={name}
        locale={language}
        eyebrow={zh ? "张人予 · Renyu Zhang" : "Renyu Zhang · 张人予"}
        headline="portfolio"
        subtitle={zh ? "产品设计 · 数据与 AI · 全栈开发" : "Product Design · Data & AI · Full-Stack Development"}
        biography={biography}
        about={{
          title: zh ? "关于张人予" : "About Renyu Zhang",
          paragraphs: [profile.title, profile.intro],
          portrait: (
            <button className="resume-portrait" type="button" onClick={openEasterEgg} onKeyDown={ignoreHeldKey}>
              <img {...resumeImage(profile.photoUrl, "portrait")} alt={`${name} · ${ui.portraitAlt}`} decoding="async" />
            </button>
          ),
        }}
        aboutIcon={{ x: 14, y: 29, label: zh ? "个人资料" : "About me" }}
        contactIcon={{ x: 77, y: 77, label: ui.contactMe }}
        folders={folders}
        email={profile.email}
        links={[{ label: ui.downloadResume, url: profile.resumeUrl }, ...(profile.linkedin ? [{ label: "LinkedIn", url: profile.linkedin }] : [])]}
        availability={profile.availability}
        now={zh ? ["浏览项目案例", "查看工作经历与教育背景", "下载 PDF 简历"] : ["Browse the project case studies", "Review experience and education", "Download the PDF résumé"]}
        skillGroups={skillGroups}
        faq={[
          { q: zh ? "求职方向" : "Target roles", a: profile.title, keywords: ["求职", "岗位", "roles", "jobs"] },
          { q: zh ? "项目有哪些？" : "What projects are here?", a: projects.map((project) => project.title).join(zh ? "、" : ", "), keywords: ["项目", "作品", "project", "portfolio"] },
          { q: zh ? "技术栈" : "Technical skills", a: skillGroups.slice(0, 3).flatMap((group) => group.skills).join(zh ? "、" : ", "), keywords: ["技能", "技术", "语言", "skill", "stack"] },
          { q: zh ? "如何联系？" : "How can I contact you?", a: profile.email, keywords: ["联系", "邮箱", "邮件", "email", "contact"] },
        ]}
        song={{ title: zh ? "桌面圆舞曲" : "Desktop Waltz", artist: zh ? "浏览器实时合成" : "Synthesized in the browser" }}
        height="100%"
        accent="var(--resume-accent)"
        deep="var(--resume-deep)"
      />
    </main>
  );
}
