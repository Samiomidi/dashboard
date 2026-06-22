import { useState, type CSSProperties, type FormEvent } from "react";

const introFloatingLogoStyle: CSSProperties = {
  position: "fixed",
  top: "calc(14px + env(safe-area-inset-top, 0px))",
  right: "calc(16px + env(safe-area-inset-right, 0px))",
  left: "auto",
  zIndex: 40,
  width: 56,
  height: 56,
  display: "grid",
  placeItems: "center",
  pointerEvents: "none",
};

const introCenteredContentStyle: CSSProperties = {
  position: "absolute",
  top: "50%",
  left: "50%",
  right: "auto",
  width: "min(390px, calc(100vw - 36px))",
  height: "auto",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 16,
  textAlign: "center",
  transform: "translate(-50%, -50%)",
  paddingTop: "calc(20px + env(safe-area-inset-top, 0px))",
  paddingBottom: "calc(118px + env(safe-area-inset-bottom, 0px))",
};

export default function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [showLogin, setShowLogin] = useState(() => window.location.pathname === "/login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (username !== "admin" || password !== "123") { setError("نام کاربری یا رمز عبور صحیح نیست."); return; }
    setError(""); setLoading(true); window.setTimeout(onLogin, 650);
  }

  return <main className={`login-shell ${showLogin ? "login-open" : "login-intro"}`} dir="rtl">
    {!showLogin ? <div aria-hidden="true" style={introFloatingLogoStyle}><img src="/icons/pwa-icon.svg" alt="" style={{ width: 46, height: 52, objectFit: "contain", filter: "drop-shadow(0 6px 9px rgba(0,0,0,.2))" }}/></div> : null}
    <div className="login-orb login-orb-one"/><div className="login-orb login-orb-two"/>
    <section className="login-card">
      <div className="login-brand-panel"><div className="login-grid"/><img className="login-turbine" src="/images/turbine-transparent.png" alt=""/>
        <button className="login-intro-button" onClick={() => { window.history.pushState({}, "", "/login"); setShowLogin(true); }} type="button">ورود <span>←</span></button>
        <div className="login-brand-content relative z-10 flex h-full flex-col justify-between" style={!showLogin ? introCenteredContentStyle : undefined}>{showLogin ? <div className="login-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه"/></div> : null}<div style={!showLogin ? { width: "100%", textAlign: "center" } : undefined}><span className="login-eyebrow" style={!showLogin ? { display: "block", width: "100%", textAlign: "center" } : undefined}>سامانه گزارش‌دهی و داشبورد مدیریتی</span><h1 style={!showLogin ? { textAlign: "center", width: "100%" } : undefined}>تصویر دقیق امروز،<br/><em>تصمیم بهتر فردا.</em></h1><p style={!showLogin ? { marginLeft: "auto", marginRight: "auto", textAlign: "center" } : undefined}>همه‌ی پروژه‌ها، گزارش‌ها و شاخص‌های کلیدی سازمان در یک فضای یکپارچه و امن.</p></div><div className="login-status"><i/> سامانه فعال و آماده به کار است</div></div>
      </div>
      <div className="login-form-panel"><div className="login-form-wrap"><div className="login-mobile-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه"/></div><span className="login-kicker">خوش آمدید</span><h2>ورود به حساب کاربری</h2><p className="login-subtitle">برای ادامه، اطلاعات حساب خود را وارد کنید.</p>
        <form onSubmit={submit} noValidate><label htmlFor="username">نام کاربری</label><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none"><path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"/></svg><input id="username" value={username} onChange={e=>{setUsername(e.target.value);setError("")}} placeholder="نام کاربری خود را وارد کنید" autoComplete="username" autoFocus/></div>
          <div className="login-label-row"><label htmlFor="password">رمز عبور</label><button type="button">رمز را فراموش کرده‌اید؟</button></div><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Z"/></svg><input id="password" type={showPassword?"text":"password"} value={password} onChange={e=>{setPassword(e.target.value);setError("")}} placeholder="رمز عبور خود را وارد کنید" autoComplete="current-password"/><button className="login-eye" type="button" onClick={()=>setShowPassword(!showPassword)} aria-label="نمایش رمز عبور"><svg viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg></button></div>
          <div className={`login-error ${error?"visible":""}`}>{error||" "}</div><button className="login-submit" type="submit" disabled={loading}>{loading?<span className="login-spinner"/>:<>ورود به داشبورد <span>←</span></>}</button></form><p className="login-security"><svg viewBox="0 0 24 24" fill="none"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg> ارتباط به‌صورت امن رمزگذاری شده است</p></div></div>
    </section><footer>© ۱۴۰۵ سامانه مدیریت پروژه — تمامی حقوق محفوظ است.</footer>
  </main>;
}
