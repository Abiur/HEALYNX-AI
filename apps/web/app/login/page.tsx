"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  Lock,
  Mail,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { api, homeFor, setSession } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button, Input } from "@/components/ui";
import { RoleHologram } from "@/components/RoleHologram";

type PortalRole = "patient" | "doctor" | "hospital" | "admin";

const ROLES_CONFIG: Record<
  PortalRole,
  {
    nameEn: string;
    nameBn: string;
    badgeEn: string;
    badgeBn: string;
    descEn: string;
    descBn: string;
    demoEmail: string;
    color: string;
    borderColor: string;
    icon: typeof HeartPulse;
  }
> = {
  patient: {
    nameEn: "Patient Portal",
    nameBn: "রোগী পোর্টাল",
    badgeEn: "Health Records & Reports",
    badgeBn: "স্বাস্থ্য তথ্য ও ল্যাব রিপোর্ট",
    descEn: "Access medical records, OCR lab reports, longitudinal health trends, and video consultations.",
    descBn: "ব্যক্তিগত স্বাস্থ্য তথ্য, প্রেসক্রিপশন, ল্যাব টেস্ট ফলাফল এবং অনলাইন ডাক্তার পরামর্শ।",
    demoEmail: "patient1@demo.medibridge.dev",
    color: "text-primary bg-primary/10",
    borderColor: "border-primary/50",
    icon: HeartPulse,
  },
  doctor: {
    nameEn: "Doctor Workspace",
    nameBn: "ডাক্তার ওয়ার্কস্পেস",
    badgeEn: "BMDC Verified Clinician",
    badgeBn: "বিএমডিসি ভেরিফায়েড চিকিৎসক",
    descEn: "Review patient history, verify lab observations, manage teleconsultations, and sign notes.",
    descBn: "রোগীর হিস্ট্রি পর্যবেক্ষণ, ল্যাব ভ্যালু অনুমোদন এবং ডিজিটাল প্রেসক্রিপশন স্বাক্ষর।",
    demoEmail: "doctor1@demo.medibridge.dev",
    color: "text-info bg-info/10",
    borderColor: "border-info/50",
    icon: Stethoscope,
  },
  hospital: {
    nameEn: "Hospital Command",
    nameBn: "হাসপাতাল কমান্ড",
    badgeEn: "Facility Operations",
    badgeBn: "হাসপাতাল পরিচালনা",
    descEn: "Manage facility departments, bed availability, visiting doctor rosters, and shift queues.",
    descBn: "হাসপাতালের সিট ক্যাপাসিটি, কনসালট্যান্ট রোস্টার এবং রোগী চেক-ইন পরিচালনা।",
    demoEmail: "hospital@demo.medibridge.dev",
    color: "text-warn bg-warn/10",
    borderColor: "border-warn/50",
    icon: Building2,
  },
  admin: {
    nameEn: "Super Admin",
    nameBn: "সিস্টেম অ্যাডমিন",
    badgeEn: "Governance & Audit",
    badgeBn: "সিকিউরিটি ও গভর্ন্যান্স",
    descEn: "Verify doctor licenses, inspect tamper-proof audit trails, and oversee system safety.",
    descBn: "ডাক্তার লাইসেন্স ভেরিফিকেশন, অপরিবর্তনীয় অডিট লগ এবং সিস্টেম সিকিউরিটি পর্যবেক্ষণ।",
    demoEmail: "admin@demo.medibridge.dev",
    color: "text-danger bg-danger/10",
    borderColor: "border-danger/50",
    icon: ShieldCheck,
  },
};

export default function Login() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const isBn = locale === "bn";

  const [activeRole, setActiveRole] = useState<PortalRole>("patient");
  const [email, setEmail] = useState("patient1@demo.medibridge.dev");
  const [password, setPassword] = useState("Demo@12345");
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [registeredSuccess, setRegisteredSuccess] = useState(false);

  // Check URL params for prefilled email from registration
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "true" && !registeredSuccess) {
      setRegisteredSuccess(true);
      const emailParam = params.get("email");
      if (emailParam && email !== emailParam) {
        setEmail(emailParam);
        setPassword("");
      }
    }
  }

  const activeConfig = ROLES_CONFIG[activeRole];
  const ActiveIcon = activeConfig.icon;

  const handleRoleChange = (role: PortalRole) => {
    setActiveRole(role);
    setEmail(ROLES_CONFIG[role].demoEmail);
    setPassword("Demo@12345");
    setErr("");
  };

  const submit = async (e?: React.FormEvent, customEmail?: string, customPass?: string) => {
    if (e) e.preventDefault();
    setBusy(true);
    setErr("");
    const loginEmail = customEmail || email;
    const loginPass = customPass || password;

    try {
      const r = await api("/auth/login", { body: { email: loginEmail, password: loginPass } });
      setSession(r.access_token, r.role);
      if (r.status === "pending") return router.push("/apply");

      const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const nextTarget = params?.get("next");
      const safeNext = nextTarget && nextTarget.startsWith("/") && !nextTarget.startsWith("//") ? nextTarget : null;

      if (r.role === "patient") {
        try {
          const p = await api("/patients/me");
          if (!p.onboarding_completed) return router.push("/onboarding");
          return router.push(safeNext || "/dashboard");
        } catch {
          return router.push(safeNext || "/dashboard");
        }
      }
      router.push(safeNext || homeFor(r.role));
    } catch (e: any) {
      if (e.code === "email_not_verified") {
        router.push(`/verify-email?email=${encodeURIComponent(loginEmail)}`);
      } else {
        setErr(
          e.message ||
            (isBn
              ? "লগইন ব্যর্থ হয়েছে। ইমেইল বা পাসওয়ার্ড সঠিক কিনা পুনরায় পরীক্ষা করুন।"
              : "Login failed. Please check your credentials or select a verified role above.")
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="hx-login relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-10">
      <div className="hx-orb hx-orb-one" aria-hidden="true" />
      <div className="hx-orb hx-orb-two" aria-hidden="true" />
      <div className="hx-grid" aria-hidden="true" />
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between">
        <Link href="/" className="group inline-flex items-center gap-3">
          <span className="hx-brand-mark"><HeartPulse className="h-7 w-7" /></span>
          <span className="text-xl font-black tracking-tight text-white sm:text-2xl">HEALYNX <span className="text-emerald-400">AI</span></span>
        </Link>
        <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-slate-300 sm:flex">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Secure</span><span className="text-slate-600">•</span><span>Smart</span><span className="text-slate-600">•</span><span>Healthcare for a better tomorrow</span>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 py-10 lg:min-h-[calc(100vh-8rem)] lg:grid-cols-[0.92fr_1.08fr] lg:gap-16 lg:py-8">
        <section className="hx-intro order-2 lg:order-1">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Intelligent care ecosystem
          </div>
          <p className="mb-2 text-lg text-slate-300">{isBn ? "স্বাগতম" : "Welcome to"}</p>
          <h1 className="max-w-xl text-5xl font-black leading-[1.04] tracking-[-0.055em] text-white sm:text-6xl xl:text-7xl">
            HEALYNX <span className="bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-400 bg-clip-text text-transparent">AI</span>
          </h1>
          <h2 className="mt-5 max-w-lg text-2xl font-semibold leading-snug text-slate-100 sm:text-3xl">
            {isBn ? <>আপনার স্বাস্থ্য, <span className="text-emerald-300">আরও স্মার্ট</span> যত্নে।</> : <>Your trusted <span className="text-emerald-300">clinical</span> portal.</>}
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400 sm:text-base">
            {isBn ? "স্বাস্থ্য রেকর্ড, ল্যাব রিপোর্ট ও AI-ভিত্তিক ইনসাইট—সবকিছু এক নিরাপদ ডিজিটাল প্ল্যাটফর্মে।" : "Access medical records, understand lab reports, and manage your healthcare journey with AI-powered intelligence."}
          </p>

          <div className="mt-8 grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
            {[
              { icon: ShieldCheck, title: isBn ? "নিরাপদ" : "Secure", sub: isBn ? "ও ব্যক্তিগত" : "& private" },
              { icon: Activity, title: isBn ? "দ্রুত" : "Fast", sub: isBn ? "অ্যাক্সেস" : "access" },
              { icon: Sparkles, title: isBn ? "AI ইনসাইট" : "AI-powered", sub: isBn ? "স্বাস্থ্য তথ্য" : "insights" },
            ].map((item) => <div key={item.title} className="hx-feature">
              <item.icon className="h-5 w-5 shrink-0 text-emerald-300 sm:h-6 sm:w-6" />
              <span className="min-w-0"><b>{item.title}</b><small>{item.sub}</small></span>
            </div>)}
          </div>

          <div className="hx-medical-art relative mt-8 hidden min-h-[260px] max-w-xl items-center justify-center md:flex">
            <div className="hx-ring hx-ring-a" /><div className="hx-ring hx-ring-b" />
            <div className="hx-shield"><HeartPulse className="h-24 w-24 text-emerald-200 sm:h-32 sm:w-32" /></div>
            <div className="hx-float hx-float-one"><Activity className="h-6 w-6 text-cyan-300" /><span>Live health insights</span></div>
            <div className="hx-float hx-float-two"><ShieldCheck className="h-6 w-6 text-emerald-300" /><span>Protected records</span></div>
            <div className="hx-float hx-float-three"><Sparkles className="h-6 w-6 text-teal-300" /><span>AI assistance</span></div>
            <div className="hx-pulse-line"><span /></div>
          </div>
          <p className="mt-5 hidden items-center gap-3 text-sm italic text-slate-500 md:flex"><span className="h-px w-12 bg-emerald-400" /> Better care. Smarter tomorrow.</p>
        </section>

        <section className="order-1 mx-auto w-full max-w-[620px] lg:order-2">
          <div className="hx-login-card">
            <div className="mb-7 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300/30 bg-emerald-300/10 text-emerald-300 shadow-[0_0_35px_rgba(16,220,170,.15)]">
                <HeartPulse className="h-8 w-8" />
              </div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.28em] text-emerald-300">HEALYNX AI · SECURE ACCESS</p>
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{isBn ? "আপনার অ্যাকাউন্টে প্রবেশ করুন" : "Login to your account"}</h2>
              <p className="mt-2 text-sm text-slate-400">{isBn ? "আপনার পোর্টাল নির্বাচন করে নিরাপদে প্রবেশ করুন" : "Continue your secure access to HEALYNX AI"}</p>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={isBn ? "রোল নির্বাচন" : "Choose a role"}>
              {(Object.keys(ROLES_CONFIG) as PortalRole[]).map((role) => {
                const cfg = ROLES_CONFIG[role];
                const Icon = cfg.icon;
                const selected = activeRole === role;
                return <button key={role} type="button" onClick={() => handleRoleChange(role)} aria-pressed={selected}
                  className={`hx-role ${selected ? "hx-role-active" : ""}`}>
                  <Icon className="mb-2 h-5 w-5" />
                  <span>{role === "patient" ? (isBn ? "রোগী" : "Patient") : role === "doctor" ? (isBn ? "ডাক্তার" : "Doctor") : role === "hospital" ? (isBn ? "হাসপাতাল" : "Hospital") : (isBn ? "অ্যাডমিন" : "Admin")}</span>
                </button>;
              })}
            </div>

            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] p-3">
              <div className="flex min-w-0 items-center gap-3">
                <Sparkles className="h-5 w-5 shrink-0 text-emerald-300" />
                <div className="min-w-0"><p className="text-xs font-bold text-white">{isBn ? "ডেমো অ্যাকাউন্ট" : "Quick demo access"}</p><p className="truncate font-mono text-[10px] text-slate-400">{activeConfig.demoEmail}</p></div>
              </div>
              <button type="button" onClick={() => submit(undefined, activeConfig.demoEmail, "Demo@12345")} disabled={busy} className="hx-demo-btn">{isBn ? "১-ক্লিক" : "1-Click Login"}</button>
            </div>

            {registeredSuccess && <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-200"><CheckCircle2 className="h-4 w-4" />{isBn ? "রেজিস্ট্রেশন সফল হয়েছে! সাইন-ইন করুন।" : "Registration successful! Please sign in."}</div>}

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-200">{isBn ? "ইমেইল ঠিকানা" : "Email address"}</label>
                <div className="hx-input-wrap"><Mail className="h-4 w-4 text-slate-500" /><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@domain.com" className="!min-h-0 !border-0 !bg-transparent !p-0 !text-sm !text-white !shadow-none focus:!ring-0" /></div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between"><label className="text-xs font-semibold text-slate-200">{isBn ? "পাসওয়ার্ড" : "Password"}</label><span className="text-[10px] text-slate-500">Demo: <b className="text-slate-300">Demo@12345</b></span></div>
                <div className="hx-input-wrap"><Lock className="h-4 w-4 text-slate-500" /><Input type={showPassword ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="!min-h-0 !border-0 !bg-transparent !p-0 !text-sm !text-white !shadow-none focus:!ring-0" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-400 transition hover:text-emerald-300" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
              </div>

              {err && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-xs text-rose-200"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{err}</span></div>}
              <Button type="submit" disabled={busy} busy={busy} className="hx-submit-btn w-full">
                <KeyRound className="mr-2 h-4 w-4" /><span>{isBn ? "পোর্টালে প্রবেশ করুন" : "Sign in to portal"}</span><ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-slate-600"><span className="h-px flex-1 bg-white/10" /> secure healthcare access <span className="h-px flex-1 bg-white/10" /></div>
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:flex-row">
              <div><p className="text-xs font-bold text-white">{isBn ? "নতুন HEALYNX AI ব্যবহারকারী?" : "New to HEALYNX AI?"}</p><p className="mt-1 text-[11px] text-slate-400">{isBn ? "বিনামূল্যে রোগী অ্যাকাউন্ট তৈরি করুন।" : "Create your patient account in just a few clicks."}</p></div>
              <Link href="/register" className="hx-register-btn">{isBn ? "ফ্রি রেজিস্টার" : "Register Free"} <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-[11px]">
              <Link href="/apply" className="inline-flex items-center gap-1.5 text-cyan-300 transition hover:text-cyan-200"><Stethoscope className="h-3.5 w-3.5" />{isBn ? "ক্লিনিশিয়ান আবেদন" : "Apply as clinician"}</Link>
              <Link href="/emergency" className="inline-flex items-center gap-1.5 text-rose-300 transition hover:text-rose-200"><PhoneCall className="h-3.5 w-3.5" />{isBn ? "জরুরি হটলাইন ৯৯৯" : "Emergency 999"}</Link>
            </div>
          </div>
          <p className="mt-5 text-center text-[10px] tracking-wide text-slate-600"><ShieldCheck className="mr-1 inline h-3 w-3 text-emerald-500" /> Your health data deserves privacy, security and care.</p>
        </section>
      </div>
    </main>
  );
}
