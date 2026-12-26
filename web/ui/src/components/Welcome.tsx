import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ProfileDto } from '../api';
import { BrandMark } from './BrandMark';
import './Welcome.css';

interface WelcomeProps {
  profiles: ProfileDto[];
  onNewTask: () => void;
  onProfiles: () => void;
}

const ADAPTERS = ['Codex', 'Claude Code', 'DeepSeek Harness'];

const ROLES = [
  {
    no: '01',
    title: '强模型 · 先议后定',
    body: '多个强模型各自出方案、互相点评, 再收敛成一份计划; 只有一位时, 由它独立规划并终审。',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.5 13.9 9.6 20 11.5 13.9 13.4 12 19.5 10.1 13.4 4 11.5 10.1 9.6Z" />
        <path d="M19 3v3M20.5 4.5h-3" />
      </svg>
    ),
  },
  {
    no: '02',
    title: '主控 · 拆解与调度',
    body: '把计划拆成带依赖的工作项, 按并发组派给执行者; 停滞、失败、重试, 都落进事件流。',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="5" r="2.2" />
        <circle cx="5.5" cy="18" r="2.2" />
        <circle cx="18.5" cy="18" r="2.2" />
        <path d="M12 7.2v4.3M12 11.5 6.6 16M12 11.5 17.4 16" />
      </svg>
    ),
  },
  {
    no: '03',
    title: '执行者 · 动手交付',
    body: '在任务工作区里读写文件、跑命令, 产物逐条登记; 只有登记过、路径合规的产物才算数。',
    icon: (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7.5 5.6 9.1 8.6 6.1" />
        <path d="M4 15.5 5.6 17.1 8.6 14.1" />
        <path d="M11.5 8H20M11.5 16H20" />
      </svg>
    ),
  },
];

const STATS = [
  { to: 3, suffix: '', label: '个原生 harness 适配', hint: 'Codex · Claude Code · DeepSeek Harness' },
  { to: 7, suffix: '', label: '个交付阶段', hint: '规划 → 讨论 → 执行 → 集成 → 验证 → 审核 → 交付' },
  { to: 74, suffix: '', label: '项自动化测试', hint: '接口 · 界面 · 事件 · 归档, 全链路回归' },
  { to: 100, suffix: '%', label: '本地运行', hint: '数据、日志与会话都只落在这台电脑' },
];

const STEPS = [
  { no: '01', title: '选人', body: '你指定强模型、主控、执行者, 以及每个配置是否允许真实调用。' },
  { no: '02', title: '过目', body: '计划原文、参与者版本、计划哈希一并锁定, 由你选择直接执行、补充内容或重新计划。' },
  { no: '03', title: '执行', body: '协作图上的每条线都来自原生事件; 需要你点头的回合, 只能由你决定。' },
  { no: '04', title: '交付', body: '验证、交叉复核、产物登记, 每一步都能在对应面板里翻到原文。' },
];

function CountUp({ to, suffix }: { to: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(to);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started) return;
        started = true;
        io.disconnect();
        const t0 = performance.now();
        const duration = 1500;
        const step = (now: number) => {
          const p = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setValue(Math.round(to * eased));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <span ref={ref} className="kn-stat-num">
      {value}
      <span className="kn-stat-suffix">{suffix}</span>
    </span>
  );
}

export function Welcome({ profiles, onNewTask, onProfiles }: WelcomeProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);
  const [pointer, setPointer] = useState({ x: 0.72, y: 0.18 });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // 滚动时逐段淡入: 进入视野才揭示, 只触发一次。
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.kn-reveal'));
    if (reduced) {
      items.forEach((item) => item.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        }
      },
      { root, threshold: 0.16, rootMargin: '0px 0px -6% 0px' },
    );
    items.forEach((item) => io.observe(item));
    return () => io.disconnect();
  }, [reduced]);

  const enabled = profiles.filter((p) => p.enabled).length;

  const track = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    setPointer({ x: (e.clientX - r.left) / Math.max(1, r.width), y: (e.clientY - r.top) / Math.max(1, r.height) });
  };

  const lightCard = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--cx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--cy', `${e.clientY - r.top}px`);
  };

  return (
    <div className="kn" ref={scrollRef} style={{ ['--mx' as string]: pointer.x, ['--my' as string]: pointer.y }}>
      <div className="kn-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <div className="kn-inner">
        <section className="kn-hero" onPointerMove={track}>
          <div className="kn-hero-copy">
            <div className="kn-eyebrow kn-rise" style={{ ['--i' as string]: 0 }}>
              Harness Hub · 本地多 Harness 协作台
            </div>
            <h1 className="kn-title kn-rise" style={{ ['--i' as string]: 1 }}>
              把最强的模型,
              <br />
              <span className="kn-grad">放进同一张工作台。</span>
            </h1>
            <p className="kn-lead kn-rise" style={{ ['--i' as string]: 2 }}>
              你点名强模型、主控与执行者。Codex、Claude Code、DeepSeek Harness 按同一份计划分工, 讨论、复核、交付; 每一次进展, 都是图上真实发生过的事件。
            </p>
            <div className="kn-ctas kn-rise" style={{ ['--i' as string]: 3 }}>
              <button className="kn-cta" onClick={onNewTask}>
                新建任务
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 8h10M9 4l4 4-4 4" />
                </svg>
              </button>
              <button className="kn-cta kn-cta-ghost" onClick={onProfiles}>
                执行配置
              </button>
            </div>
            <ul className="kn-meta kn-rise" style={{ ['--i' as string]: 4 }}>
              <li>本机运行</li>
              <li>产物留在项目目录</li>
              <li>计划必须经你批准</li>
              {enabled > 0 ? <li>已启用 {enabled} 个执行配置</li> : null}
            </ul>
          </div>

          <div className="kn-art kn-rise" style={{ ['--i' as string]: 2 }}>
            <div className="kn-art-glow" aria-hidden="true" />
            <div className="kn-emblem" aria-hidden="true">
              <span className="kn-ring kn-ring-2" />
              <span className="kn-ring kn-ring-1" />
              <span className="kn-emblem-mark">
                <BrandMark size={172} />
              </span>
            </div>
            <span className="kn-tag kn-tag-1">
              <i style={{ background: '#8b7bff' }} />
              Codex
            </span>
            <span className="kn-tag kn-tag-2">
              <i style={{ background: '#f2b455' }} />
              Claude Code
            </span>
            <span className="kn-tag kn-tag-3">
              <i style={{ background: '#4fd1c5' }} />
              DeepSeek Harness
            </span>
            <span className="kn-art-hint">{reduced ? 'HARNESS HUB' : '一份计划 · 多模型协作 · 本地运行'}</span>
          </div>
        </section>

        <section className="kn-section">
          <div className="kn-reveal">
            <div className="kn-kicker">THE WORKBENCH</div>
            <h2 className="kn-h2">一个任务, 三个角色, 各司其职。</h2>
            <p className="kn-p">
              不是把所有事丢给一个 Agent。方向由强模型定, 活由主控拆、执行者干; 需要复核时, 再由另一位强模型独立看一遍。
            </p>
          </div>
          <div className="kn-cards">
            {ROLES.map((role, index) => (
              <article
                key={role.no}
                className="kn-card kn-reveal"
                style={{ ['--d' as string]: `${index * 110}ms` }}
                onPointerMove={lightCard}
              >
                <div className="kn-card-top">
                  <span className="kn-card-ico">{role.icon}</span>
                  <span className="kn-card-no">{role.no}</span>
                </div>
                <h3>{role.title}</h3>
                <p>{role.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="kn-section">
          <div className="kn-reveal">
            <div className="kn-kicker">SIGNALS</div>
            <h2 className="kn-h2">数字不大, 每一项都测过。</h2>
          </div>
          <div className="kn-stats kn-reveal" style={{ ['--d' as string]: '80ms' }}>
            {STATS.map((stat) => (
              <div className="kn-stat" key={stat.label}>
                <CountUp to={stat.to} suffix={stat.suffix} />
                <div className="kn-stat-label">{stat.label}</div>
                <div className="kn-stat-hint">{stat.hint}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="kn-section">
          <div className="kn-reveal">
            <div className="kn-kicker">YOUR CALL</div>
            <h2 className="kn-h2">每一份计划, 都等你点头。</h2>
            <p className="kn-p">
              程序不会擅自加人、换模型, 也不会降低推理配置。你批准的是带哈希的那一版; 范围一变, 就重新确认。
            </p>
          </div>
          <div className="kn-steps">
            {STEPS.map((step, index) => (
              <div className="kn-step kn-reveal" key={step.no} style={{ ['--d' as string]: `${index * 100}ms` }}>
                <div className="kn-step-no">{step.no}</div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="kn-final kn-reveal">
          <div className="kn-final-halo" aria-hidden="true" />
          <div className="kn-eyebrow" style={{ justifyContent: 'center' }}>
            READY WHEN YOU ARE
          </div>
          <h2>现在, 交办第一个任务。</h2>
          <p>从头到尾只需要想清楚三件事: 做什么、谁来做、做成什么样。</p>
          <div className="kn-ctas">
            <button className="kn-cta" onClick={onNewTask}>
              新建任务
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </button>
            <button className="kn-cta kn-cta-ghost" onClick={onProfiles}>
              先看执行配置
            </button>
          </div>
        </section>

        <div className="kn-foot">
          <span className="kn-adapters">
            {ADAPTERS.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </span>
          Harness Hub · 本地运行 · 数据不出这台电脑
        </div>
      </div>
    </div>
  );
}
