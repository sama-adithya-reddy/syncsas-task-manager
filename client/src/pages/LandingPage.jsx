import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Columns3,
  Laptop,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import PlannerScene from '../components/scene/PlannerScene';
import Logo from '../components/ui/Logo';
import dashboard from '../previews/dashboard.png';
import board from '../previews/tasks-board.png';
import calendar from '../previews/calendar.png';
import analytics from '../previews/analytics.png';
import './landing.css';

const profile = 'https://github.com/sama-adithya-reddy';
const views = [
  ['Dashboard', LayoutDashboard, dashboard, 'See what needs attention today and which deadlines are approaching.'],
  ['Kanban', Columns3, board, 'Move tasks from To do through In progress to Completed.'],
  ['Calendar', CalendarDays, calendar, 'Choose a day to review deadlines or schedule a task.'],
  ['Analytics', ChartNoAxesCombined, analytics, 'Compare tasks created and completed over time.'],
];

function Navigation() {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const [dark, setDark] = useState(() => getComputedStyle(document.documentElement).colorScheme === 'dark');
  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem('tf.theme', JSON.stringify(theme));
    } catch {
      /* Only this visit. */
    }
  }
  const links = (
    <>
      <a href="#features">Features</a>
      <a href="#overview">Product overview</a>
      <a href="#about">About</a>
    </>
  );
  return (
    <header
      className="tf-width relative z-10 flex items-center justify-between gap-2 py-5 sm:py-6"
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          setOpen(false);
          trigger.current.focus();
        }
      }}
    >
      <Logo />
      <nav className="hidden items-center gap-9 text-sm font-medium lg:flex">{links}</nav>
      <div className="flex items-center gap-2 sm:gap-5">
        <button className="tool" onClick={toggle} aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <Link className="hidden text-sm font-semibold sm:block" to="/login">
          Log in
        </Link>
        <Link className="tf-action tf-small" to="/register">
          Get started
        </Link>
        <button
          className="tool lg:hidden"
          ref={trigger}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="public-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav
          id="public-menu"
          aria-label="Mobile"
          onClick={() => setOpen(false)}
          className="card enter absolute inset-x-0 top-full grid gap-1 p-3 font-medium shadow-lg lg:hidden"
        >
          {links}
          <Link to="/login">Log in</Link>
        </nav>
      )}
    </header>
  );
}

function Showcase() {
  const [index, select] = useState(0);
  const [label, , src, description] = views[index];
  return (
    <section id="overview" className="tf-width py-14 text-center sm:py-20">
      <p className="tf-caption">Product overview</p>
      <h2 className="tf-title">One plan, four views.</h2>
      <div
        role="group"
        aria-label="Product previews"
        className="my-7 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 sm:inline-flex"
      >
        {views.map(([name, Icon], i) => (
          <button
            key={name}
            aria-pressed={i === index}
            onClick={() => select(i)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:text-slate-900 aria-pressed:bg-white aria-pressed:text-brand-700 aria-pressed:shadow-sm sm:px-5"
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </div>
      <figure>
        <figcaption aria-live="polite" className="mb-7 min-h-12 text-slate-600 sm:min-h-6">
          {description}
        </figcaption>
        <div className="tf-screen">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600">
            <span>TaskFlow AI / {label}</span>
            <span>Demo data</span>
          </div>
          <div className="aspect-[3/2] overflow-y-auto" tabIndex={0} role="region" aria-label={label + ' preview'}>
            <img
              key={label}
              className="w-full"
              src={src}
              alt={'TaskFlow ' + label + ' with sample project tasks'}
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </figure>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="tf-public bg-white text-slate-900">
      <div className="tf-sky">
        <Navigation />
        <main className="tf-width tf-hero">
          <div className="tf-copy">
            <p className="tf-caption inline-flex items-center gap-2">
              <Sparkles size={17} /> AI-assisted task planning
            </p>
            <h1>
              Organize your day.
              <br />
              <span className="text-brand-600">Simplify your life.</span>
            </h1>
            <p className="max-w-md text-base leading-relaxed text-slate-600 sm:text-lg">
              Turn ideas into tasks, plan your week and track progress in one personal workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="tf-action" to="/register">
                Get started <ArrowRight size={18} />
              </Link>
              <Link className="tf-action tf-secondary" to="/login">
                Sign in
              </Link>
            </div>
          </div>
          <div className="tf-scene">
            <PlannerScene />
          </div>
        </main>
      </div>
      <section id="features" aria-label="Features" className="border-y border-slate-200">
        <div className="tf-width grid gap-7 py-10 md:grid-cols-3 md:gap-10">
          {[
            [ListChecks, 'Prioritize your day', 'Set deadlines, group tasks by category and check off each step.'],
            [
              Sparkles,
              'Draft a plan',
              'Review and edit suggested steps before saving. Try the built-in mock planner or opt into live AI where available.',
            ],
            [
              Laptop,
              'Pick up anywhere',
              'Sign in on another device to find your tasks, preferences and progress.',
            ],
          ].map(([Icon, title, text]) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-1 shrink-0 text-brand-600" size={22} />
              <div>
                <h2 className="font-semibold tracking-tight">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <Showcase />
      <section id="about" className="border-y border-slate-200 bg-slate-50">
        <div className="tf-width flex flex-wrap items-center justify-between gap-6 py-14">
          <div>
            <p className="tf-caption">About TaskFlow AI</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Built by Sama Adithya Reddy</h2>
            <p className="mt-2 text-sm text-slate-600">
              A personal productivity project built with React, Express and MongoDB, with AI assistance.
            </p>
          </div>
          <a className="tf-action tf-secondary" href={profile}>
            GitHub <ArrowUpRight size={17} />
          </a>
        </div>
      </section>
      <footer className="tf-width flex flex-wrap items-center justify-between gap-6 py-9">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
          <a href={profile}>GitHub</a>
          <Link to="/login">Log in</Link>
          <Link to="/register">Register</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
        <small className="text-slate-600">By Sama Adithya Reddy</small>
      </footer>
    </div>
  );
}
