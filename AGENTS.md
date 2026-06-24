# Agent README

این فایل راهنمای کار agentها روی این پروژه است. قبل از تغییر کد، ساختار و قراردادهای زیر را رعایت کن.

## Project Snapshot

- اپلیکیشن یک داشبورد فارسی و راست به چپ برای مدیریت پروژه است.
- Stack اصلی: React 19، TypeScript، Vite 7، Tailwind CSS 4، Chart.js، ExcelJS و Zod.
- مسیرهای اصلی داخل اپ شامل login، home، dashboard، reporting و admin هستند و routing عمدتا در state و history مرورگر مدیریت می‌شود.
- داده‌های اصلی داشبورد از `src/data/dashboardData.ts` و در حالت public از `src/data/dashboard.public.json` می‌آیند.
- ذخیره‌سازی مرورگر در localStorage/sessionStorage انجام می‌شود و API فرضی داده‌ها روی `/api/dashboard-data` قرار دارد.

## Common Commands

```powershell
npm run dev
npm run build
npm run preview
```

- برای بررسی نهایی تغییرات، حداقل `npm run build` را اجرا کن.
- For phone access on the same Wi-Fi, always run Vite with `npm run dev -- --host 0.0.0.0` so the app is reachable from LAN devices.
- اگر dev server لازم شد، Vite را با `npm run dev -- --host 127.0.0.1` بالا بیاور.
- تست خودکار مجزا در `package.json` تعریف نشده است.

## Important Files

- `src/App.tsx`: مرکز orchestration اپ، احراز ورود، routing، theme، انتخاب پروژه، draftها و bug reportها.
- `src/types/dashboard.ts`: قراردادهای داده‌ای پروژه، فیلترها، نمودارها، دسترسی‌ها و bug reportها.
- `src/hooks/useDashboardData.ts`: بارگذاری، persist و draft داده‌های داشبورد.
- `src/hooks/useDashboardFilters.ts`: فیلترهای dashboard و انتخاب پروژه.
- `src/services/dashboardDataService.ts`: normalization، derive logic پروژه و گزینه‌های فیلتر.
- `src/services/dashboardStorage.ts`: localStorage و fetch به `/api/dashboard-data`.
- `src/services/dashboardExcelService.ts` و `src/services/excel/*`: import/export اکسل برای admin و reporting.
- `src/screens/*`: صفحه‌های اصلی.
- `src/components/*`: UI عمومی، layout، dashboard cards، charts، forms و bug report modal.
- `src/index.css`: Tailwind setup، فونت Vazirmatn، RTL، حالت تاریک، responsive fixes و استایل‌های global.

## Coding Guidelines

- از الگوهای موجود پروژه پیروی کن؛ abstraction جدید فقط وقتی اضافه شود که واقعا پیچیدگی یا تکرار را کم کند.
- داده‌های dashboard را از مسیرهای سرویس موجود عبور بده تا normalization و derive logic حفظ شود.
- برای تغییرات داده‌ای، `DashboardData` و `ProjectRecord` در `src/types/dashboard.ts` را مبنا قرار بده.
- تغییرات UI باید RTL، فارسی، mobile و dark mode را در نظر بگیرد.
- Tailwind classها در JSX سبک غالب پروژه هستند؛ CSS global را فقط برای رفتارهای سراسری یا overrideهای ضروری تغییر بده.
- از تغییرات بی‌ربط و refactorهای وسیع پرهیز کن.
- کامنت فقط برای منطق غیر واضح اضافه شود.

## Persian and Encoding Rules

- اپ فارسی و `dir="rtl"` است. متن‌ها، فاصله‌ها، alignment و ترتیب آیکون/متن باید برای RTL درست باشند.
- همه فایل‌های متنی پروژه باید UTF-8 بمانند. متن فارسی نباید به mojibake مثل `Ø§`, `Ù`, `â€`, `���` یا کاراکترهای ناخوانا تبدیل شود.
- برای ویرایش فایل‌ها، اولویت با `apply_patch` است. از PowerShell کلاسیک با `Get-Content | Set-Content` یا `.Replace(...) | Set-Content` برای فایل‌های فارسی استفاده نکن، مگر اینکه encoding را صریح و درست تنظیم کرده باشی.
- اگر ناچار شدی از PowerShell برای نوشتن فایل استفاده کنی، فقط با UTF-8 صریح بنویس:

```powershell
[System.IO.File]::WriteAllText($path, $content, [System.Text.UTF8Encoding]::new($false))
```

- از `Set-Content` بدون `-Encoding utf8` استفاده نکن. در Windows PowerShell ممکن است فایل را با ANSI یا UTF-16 بنویسد و متن فارسی را خراب کند.
- بعد از هر تغییر روی فایل‌های دارای متن فارسی، با `rg -n "Ø|Ù|â€|���" src AGENTS.md` چک کن که mojibake وارد پروژه نشده باشد.
- اگر در یک فایل متن فارسی خراب دیدی، قبل از ادامه تغییرات گسترده، همان فایل را تمیز و UTF-8 کن؛ متن خراب را روی همان فایل تکثیر نکن.
- اگر ابزار یا ترمینال متن فارسی را درست نمایش نمی‌دهد، نتیجه را مبنا نگیر؛ فایل را با روش UTF-8-safe بخوان یا با build/مرورگر صحت UI را بررسی کن.

## Data and Persistence Notes

- `loadDashboardData` ابتدا localStorage را می‌خواند و در نبود داده، `initialDashboardData` را برمی‌گرداند.
- `useDashboardData` بعد از mount تلاش می‌کند `/api/dashboard-data` را fetch کند و داده remote را normalize کند.
- `writeDashboardData` هم localStorage را به‌روزرسانی می‌کند و هم `POST /api/dashboard-data` می‌زند.
- تغییر پروژه در reporting می‌تواند به عنوان draft موقت ذخیره شود؛ حذف یا تغییر کلیدهای localStorage ممکن است workflow پیش‌نمایش را بشکند.
- bug reportها با screenshot context، filter state و attachment در داده dashboard ذخیره می‌شوند.

## UI and UX Notes

- Design system بیشتر operational/dashboard است: متراکم، قابل اسکن و کاربردی.
- کارت‌ها، جدول‌ها، فیلترها، modalها و chartها باید روی موبایل overflow یا overlap نداشته باشند.
- هر جا کاربر داده‌ای وارد یا تغییر داده که هنوز ذخیره نشده است، قبل از تغییر منو، تغییر تب، تغییر زیرتب یا خروج از صفحه باید با همان `ConfirmModal` موجود و همان استایل اپ هشدار ذخیره‌نشدن نمایش داده شود؛ کاربر باید فرصت ذخیره‌کردن داشته باشد و تغییر مسیر بدون هشدار مجاز نیست.
- تغییرات باید برای light/dark mode بررسی شوند.
- فونت اصلی `Vazirmatn` است و از Google Fonts در `src/index.css` import می‌شود.
- برای آیکون‌ها از الگوی موجود در `src/components/icons` استفاده کن.

## Excel and Import/Export Notes

- منطق ExcelJS در `src/services/excel` تقسیم شده است. تغییر import/export را همان‌جا اعمال کن.
- `exceljsDefinedNamesPatch.ts` و helperهای references/text/rows را قبل از دستکاری workbook بررسی کن.
- خروجی‌های اکسل باید با فرم‌های reporting و ساختار admin هم‌خوان بمانند.

## Before Finishing

- `npm run build` را اجرا کن و نتیجه را گزارش بده.
- اگر UI تغییر کرده، اپ را در مرورگر یا حداقل با dev server بررسی کن.
- اگر build یا verification به دلیل محدودیت محیط اجرا نشد، علت دقیق را در پاسخ نهایی بگو.
- وضعیت git را چک کن و تغییرات unrelated کاربر را revert نکن.
