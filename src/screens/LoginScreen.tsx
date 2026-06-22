import { useState, type CSSProperties, type FormEvent } from "react";

const introViewportStyle: CSSProperties = {
  position: "relative",
  width: "100vw",
  minHeight: "100vh",
  minHeight: "100dvh",
  overflow: "hidden",
  background: "linear-gradient(150deg,#081723 0%,#102b38 58%,#164a4c 125%)",
  color: "#ffffff",
};

const introGridStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 0,
  opacity: 0.1,
  backgroundImage: "linear-gradient(rgba(255,255,255,.35) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.35) 1px,transparent 1px)",
  backgroundSize: "42px 42px",
  WebkitMaskImage: "linear-gradient(to bottom,black,transparent)",
  maskImage: "linear-gradient(to bottom,black,transparent)",
};

const introOverlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 2,
  background: "linear-gradient(to bottom,rgba(8,23,35,.1) 0%,rgba(8,23,35,.3) 42%,rgba(8,23,35,.78) 76%,rgba(8,23,35,.96) 100%)",
  pointerEvents: "none",
};

const introLogoStyle: CSSProperties = {
  position: "fixed",
  top: "calc(14px + env(safe-area-inset-top, 0px))",
  right: "calc(16px + env(safe-area-inset-right, 0px))",
  left: "auto",
  zIndex: 10,
  width: 56,
  height: 56,
  display: "grid",
  placeItems: "center",
  pointerEvents: "none",
};

const introTurbineStyle: CSSProperties = {
  position: "fixed",
  zIndex: 1,
  width: "min(760px, 118vw)",
  maxWidth: "none",
  left: "50%",
  top: "30%",
  opacity: 0.34,
  transform: "translate(-50%, -50%)",
  filter: "grayscale(.18) contrast(1.06) drop-shadow(0 18px 22px rgba(0,0,0,.32))",
  pointerEvents: "none",
};

const introContentStyle: CSSProperties = {
  position: "fixed",
  zIndex: 5,
  top: "50%",
  left: "50%",
  right: "auto",
  width: "min(620px, calc(100vw - 32px))",
  transform: "translate(-50%, -50%)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  paddingTop: "calc(12px + env(safe-area-inset-top, 0px))",
  paddingBottom: "calc(118px + env(safe-area-inset-bottom, 0px))",
};

const introEyebrowStyle: CSSProperties = {
  display: "block",
  width: "100%",
  margin: "0 0 18px",
  color: "#64dfc5",
  fontSize: "clamp(14px, 4vw, 22px)",
  fontWeight: 800,
  lineHeight: 1.8,
  textAlign: "center",
};

const introTitleStyle: CSSProperties = {
  width: "100%",
  margin: 0,
  color: "#ffffff",
  fontSize: "clamp(36px, 10.5vw, 70px)",
  lineHeight: 1.45,
  fontWeight: 900,
  letterSpacing: "-1px",
  textAlign: "center",
};

const introDescriptionStyle: CSSProperties = {
  width: "min(560px, 100%)",
  margin: "22px auto 0",
  color: "#c3d2d8",
  fontSize: "clamp(15px, 4vw, 24px)",
  lineHeight: 2,
  textAlign: "center",
};

const introButtonStyle: CSSProperties = {
  position: "fixed",
  zIndex: 8,
  left: "50%",
  right: "auto",
  bottom: "calc(44px + env(safe-area-inset-bottom, 0px))",
  width: "min(600px, calc(100vw - 32px))",
  height: 58,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 12,
  border: "1px solid rgba(103,226,200,.55)",
  borderRadius: 18,
  background: "rgba(15,53,61,.82)",
  color: "#fff",
  boxShadow: "0 15px 40px rgba(0,0,0,.3)",
  backdropFilter: "blur(12px)",
  font: "inherit",
  fontWeight: 900,
  fontSize: 20,
  cursor: "pointer",
  transform: "translateX(-50%)",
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

  if (!showLogin) {
    return <main className="login-shell login-intro" dir="rtl" style={introViewportStyle}>
      <div aria-hidden="true" style={introGridStyle} />
      <img src="/images/turbine-transparent.png" alt="" style={introTurbineStyle} />
      <div aria-hidden="true" style={introOverlayStyle} />
      <div aria-hidden="true" style={introLogoStyle}>
        <img src="/icons/pwa-icon.svg" alt="" style={{ width: 46, height: 52, objectFit: "contain", filter: "drop-shadow(0 6px 9px rgba(0,0,0,.2))" }} />
      </div>
      <section style={introContentStyle}>
        <span style={introEyebrowStyle}>سامانه گزارش‌دهی و داشبورد مدیریتی</span>
        <h1 style={introTitleStyle}>تصویر دقیق امروز،<br /><em style={{ color: "#67e2c8", fontStyle: "normal" }}>تصمیم بهتر فردا.</em></h1>
        <p style={introDescriptionStyle}>همه‌ی پروژه‌ها، گزارش‌ها و شاخص‌های کلیدی سازمان در یک فضای یکپارچه و امن.</p>
      </section>
      <button style={introButtonStyle} onClick={() => { window.history.pushState({}, "", "/login"); setShowLogin(true); }} type="button">ورود <span>←</span></button>
    </main>;
  }

  return <main className="login-shell login-open" dir="rtl">
    <div className="login-orb login-orb-one"/><div className="login-orb login-orb-two"/>
    <section className="login-card">
      <div className="login-brand-panel"><div className="login-grid"/><img className="login-turbine" src="/images/turbine-transparent.png" alt=""/>
        <div className="login-brand-content relative z-10 flex h-full flex-col justify-between"><div className="login-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه"/></div><div><span className="login-eyebrow">سامانه گزارش‌دهی و داشبورد مدیریتی</span><h1>تصویر دقیق امروز،<br/><em>تصمیم بهتر فردا.</em></h1><p>همه‌ی پروژه‌ها، گزارش‌ها و شاخص‌های کلیدی سازمان در یک فضای یکپارچه و امن.</p></div><div className="login-status"><i/> سامانه فعال و آماده به کار است</div></div>
      </div>
      <div className="login-form-panel"><div className="login-form-wrap"><div className="login-mobile-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه"/></div><span className="login-kicker">خوش آمدید</span><h2>ورود به حساب کاربری</h2><p className="login-subtitle">برای ادامه، اطلاعات حساب خود را وارد کنید.</p>
        <form onSubmit={submit} noValidate><label htmlFor="username">نام کاربری</label><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none"><path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"/></svg><input id="username" value={username} onChange={e=>{setUsername(e.target.value);setError("")}} placeholder="نام کاربری خود را وارد کنید" autoComplete="username" autoFocus/></div>
          <div className="login-label-row"><label htmlFor="password">رمز عبور</label><button type="button">رمز را فراموش کرده‌اید؟</button></div><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Z"/></svg><input id="password" type={showPassword?"text":"password"} value={password} onChange={e=>{setPassword(e.target.value);setError("")}} placeholder="رمز عبور خود را وارد کنید" autoComplete="current-password"/><button className="login-eye" type="button" onClick={()=>setShowPassword(!showPassword)} aria-label="نمایش رمز عبور"><svg viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg></button></div>
          <div className={`login-error ${error?"visible":""}`}>{error||" "}</div><button className="login-submit" type="submit" disabled={loading}>{loading?<span className="login-spinner"/>:<>ورود به داشبورد <span>←</span></>}</button></form><p className="login-security"><svg viewBox="0 0 24 24" fill="none"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg> ارتباط به‌صورت امن رمزگذاری شده است</p></div></div>
    </section><footer>© ۱۴۰۵ سامانه مدیریت پروژه — تمامی حقوق محفوظ است.</footer>
  </main>;
}
