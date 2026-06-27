import { useState, type FormEvent } from "react";
import type { AccessUser } from "../types/dashboard";

export default function LoginScreen({ onFailedLogin, onLogin, users = [] }: { onFailedLogin?: (username: string) => void; onLogin: (user: AccessUser) => void; users?: AccessUser[] }) {
  const [showLogin, setShowLogin] = useState(() => window.location.pathname === "/login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function openLogin() {
    window.history.pushState({}, "", "/login");
    setShowLogin(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const matchedUser = users.find((user) => user.username === username.trim() && user.password === password && user.status === "active");
    if (!matchedUser) {
      setError("نام کاربری یا رمز عبور صحیح نیست.");
      onFailedLogin?.(username.trim());
      return;
    }
    setError("");
    setLoading(true);
    window.setTimeout(() => onLogin(matchedUser), 650);
  }
  return <main className={`login-shell ${showLogin ? "login-open" : "login-intro"}`} dir="rtl">
    <div className="login-orb login-orb-one" />
    <div className="login-orb login-orb-two" />

    <section className="login-card">
      <div className="login-brand-panel">
        <div className="login-grid" />
        <img className="login-turbine" src="/images/turbine-transparent.png" alt="" />
        <div className="login-brand-content relative z-10 flex h-full flex-col justify-between">
          <div className="login-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه" /></div>
          <div>
            <span className="login-eyebrow">سامانه گزارش‌دهی و داشبورد مدیریتی</span>
            <h1>تصویر دقیق امروز،<br /><em>تصمیم بهتر فردا.</em></h1>
            <p>همه‌ی پروژه‌ها، گزارش‌ها و شاخص‌های کلیدی سازمان در یک فضای یکپارچه و امن.</p>
          </div>
          <div className="login-status"><i /> سامانه فعال و آماده به کار است</div>
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo"><img src="/icons/pwa-icon.svg" alt="لوگوی سامانه" /></div>
          <span className="login-kicker">خوش آمدید</span>
          <h2>ورود به حساب کاربری</h2>
          <p className="login-subtitle">برای ادامه، اطلاعات حساب خود را وارد کنید.</p>
          <form onSubmit={submit} noValidate>
            <label htmlFor="username">نام کاربری</label>
            <div className="login-input-wrap">
              <svg viewBox="0 0 24 24" fill="none"><path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" /></svg>
              <input id="username" value={username} onChange={e => { setUsername(e.target.value); setError(""); }} placeholder="نام کاربری خود را وارد کنید" autoComplete="username" autoFocus={showLogin} tabIndex={showLogin ? 0 : -1} />
            </div>

            <div className="login-label-row">
              <label htmlFor="password">رمز عبور</label>
              <button type="button" tabIndex={showLogin ? 0 : -1}>رمز را فراموش کرده‌اید؟</button>
            </div>
            <div className="login-input-wrap">
              <svg viewBox="0 0 24 24" fill="none"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Z" /></svg>
              <input id="password" type={showPassword ? "text" : "password"} value={password} onChange={e => { setPassword(e.target.value); setError(""); }} placeholder="رمز عبور خود را وارد کنید" autoComplete="current-password" tabIndex={showLogin ? 0 : -1} />
              <button className="login-eye" type="button" onClick={() => setShowPassword(!showPassword)} aria-label="نمایش رمز عبور" tabIndex={showLogin ? 0 : -1}>
                <svg viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></svg>
              </button>
            </div>

            <div className={`login-error ${error ? "visible" : ""}`}>{error || " "}</div>
            <button className="login-submit" type="submit" disabled={loading || !showLogin} tabIndex={showLogin ? 0 : -1}>{loading ? <span className="login-spinner" /> : <>ورود به داشبورد <span>←</span></>}</button>
          </form>
          <p className="login-security"><svg viewBox="0 0 24 24" fill="none"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></svg> ارتباط به‌صورت امن رمزگذاری شده است</p>
        </div>
      </div>
    </section>

    <button className="login-intro-button" onClick={openLogin} type="button" aria-hidden={showLogin} tabIndex={showLogin ? -1 : 0}>ورود <span>←</span></button>
    <footer>© ۱۴۰۵ سامانه مدیریت پروژه — تمامی حقوق محفوظ است.</footer>
  </main>;
}
