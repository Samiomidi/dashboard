import fs from "node:fs";

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

const roles = [
  { id: "dataContributor", name: "واردکننده دیتا", tone: "emerald", description: "ثبت و اصلاح اطلاعات پروژه‌های منتسب و ارسال برای تایید.", scope: "پروژه‌های اساین‌شده", nextStep: "تاییدکننده داده", permissions: ["createDraft", "submitData"] },
  { id: "dataApprover", name: "تاییدکننده داده", tone: "cyan", description: "بررسی داده‌های واردکنندگان، تایید، رد یا درخواست اصلاح.", scope: "زیرمجموعه سازمانی", nextStep: "مدیرعامل", permissions: ["viewDashboard", "approveSenior"] },
  { id: "executiveViewer", name: "مدیرعامل", tone: "amber", description: "مشاهده داده‌های تاییدشده مدیران ارشد و تایید نهایی انتشار.", scope: "داده‌های تایید ارشد", nextStep: "مدیران هلدینگ", permissions: ["viewDashboard", "approveCeo"] },
  { id: "holdingViewer", name: "مدیر هلدینگ", tone: "violet", description: "مشاهده فقط داده‌هایی که مدیرعامل تایید و منتشر کرده است.", scope: "داده‌های تایید مدیرعامل", nextStep: "پایان جریان", permissions: ["viewPublished"] },
  { id: "admin", name: "ادمین", tone: "slate", description: "مدیریت کامل سامانه، کاربران، نقش‌ها، داده‌ها و تنظیمات.", scope: "همه سامانه", nextStep: "همه مراحل", permissions: ["adminAll", "manageUsers", "viewDashboard", "createDraft", "submitData", "approveSenior", "approveCeo", "viewPublished"] },
];

const projectsSeed = [
  ["PRJ-1403-001", "سامانه مدیریت قراردادها", "در حال اجرا", "شرکت توسعه فناوری آریا", "خارج هلدینگ", "100001", "ریالی، ارزی", "دلار", 68000000000, 120000, 580000, 67, "1403/02/01", "1404/09/30"],
  ["PRJ-1403-002", "پرتال خدمات مشتریان", "در انتظار تایید", "شرکت بازرگانی سپهر", "خارج هلدینگ", "100014", "ریالی، ارزی", "دلار", 44500000000, 35000, 575000, 18, "1403/07/15", "1404/12/20"],
  ["PRJ-1403-003", "بازسازی مرکز داده", "تکمیل شده", "معاونت فناوری هلدینگ", "داخل هلدینگ", "100028", "ریالی، ارزی", "دلار", 96000000000, 210000, 560000, 100, "1402/11/01", "1403/10/30"],
  ["PRJ-1403-004", "داشبورد مالی هلدینگ", "در حال اجرا", "شرکت سرمایه‌گذاری پارس", "داخل هلدینگ", "100043", "ریالی", "", 38000000000, 0, 0, 58, "1403/03/20", "1404/06/31"],
  ["PRJ-1403-005", "اتوماسیون منابع انسانی", "متوقف شده", "مدیریت منابع انسانی هلدینگ", "داخل هلدینگ", "100057", "ریالی، ارزی", "دلار", 29000000000, 15000, 570000, 23, "1403/01/18", "1404/04/30"],
  ["PRJ-1403-006", "سامانه پایش تولید", "در حال اجرا", "شرکت تولیدی نوآوران", "خارج هلدینگ", "100066", "ریالی، ارزی", "دلار", 52000000000, 80000, 590000, 54, "1403/02/25", "1404/08/15"],
  ["PRJ-1403-007", "یکپارچه‌سازی انبارها", "در حال اجرا", "شرکت پخش افق", "خارج هلدینگ", "100079", "ریالی، ارزی", "دلار", 73000000000, 45000, 585000, 36, "1403/05/10", "1404/11/10"],
  ["PRJ-1403-008", "اپلیکیشن میدانی فروش", "تکمیل شده", "شرکت فروش دیجیتال مهر", "خارج هلدینگ", "100083", "ریالی، ارزی", "دلار", 31000000000, 22000, 565000, 100, "1402/09/01", "1403/08/30"],
  ["PRJ-1403-009", "سامانه مدیریت اسناد", "در انتظار تایید", "اداره حقوقی و اسناد", "داخل هلدینگ", "100094", "ریالی، ارزی", "دلار", 25000000000, 8000, 600000, 12, "1403/09/01", "1404/12/29"],
  ["PRJ-1403-010", "نوسازی شبکه شعب", "در حال اجرا", "شبکه شعب شرق", "خارج هلدینگ", "100108", "ریالی، ارزی", "دلار", 88000000000, 160000, 595000, 31, "1403/04/01", "1405/02/31"],
];

const managerUsers = [
  ["u-pm-01", "مریم", "نادری", "pm.naderi", ["PRJ-1403-001"]],
  ["u-pm-02", "علی", "رضایی", "pm.rezaei", ["PRJ-1403-002"]],
  ["u-pm-03", "سارا", "کیانی", "pm.kiani", ["PRJ-1403-003"]],
  ["u-pm-04", "حامد", "احمدی", "pm.ahmadi", ["PRJ-1403-004"]],
  ["u-pm-05", "نیما", "شریفی", "pm.sharifi", ["PRJ-1403-005"]],
  ["u-pm-06", "الهام", "مرادی", "pm.moradi", ["PRJ-1403-006"]],
  ["u-pm-07", "رضا", "کاظمی", "pm.kazemi", ["PRJ-1403-007"]],
  ["u-pm-08", "فاطمه", "جعفری", "pm.jafari", ["PRJ-1403-008"]],
  ["u-pm-09", "پویا", "اکبری", "pm.akbari", ["PRJ-1403-009"]],
  ["u-pm-10", "نگار", "سلطانی", "pm.soltani", ["PRJ-1403-010"]],
];

const seniorUsers = [
  ["u-senior-01", "رضا", "کریمی", "senior.karimi", ["u-pm-01", "u-pm-02", "u-pm-03", "u-pm-04"]],
  ["u-senior-02", "لیلا", "صادقی", "senior.sadeghi", ["u-pm-05", "u-pm-06", "u-pm-07"]],
  ["u-senior-03", "فرهاد", "موسوی", "senior.mousavi", ["u-pm-08", "u-pm-09", "u-pm-10"]],
];

const financeUsers = [
  ["u-fin-01", "سینا", "مرادیان", "finance.moradian", ["PRJ-1403-001", "PRJ-1403-004", "PRJ-1403-007"]],
  ["u-fin-02", "ترانه", "حسینی", "finance.hosseini", ["PRJ-1403-002", "PRJ-1403-005", "PRJ-1403-008"]],
  ["u-fin-03", "بابک", "حیدری", "finance.heydari", ["PRJ-1403-003", "PRJ-1403-006", "PRJ-1403-009", "PRJ-1403-010"]],
];

function formatRial(value) {
  return `${Math.round(value).toLocaleString("en-US")} ریال`;
}

function formatCurrency(value, currency = "دلار") {
  return `${Math.round(value).toLocaleString("en-US")} ${currency}`;
}

function userFullName(user) {
  return `${user.firstName} ${user.lastName}`;
}

function makeUser([id, firstName, lastName, username, projectIds], title, roleId, managerId = "") {
  return {
    id,
    firstName,
    lastName,
    username,
    password: "123456",
    title,
    roleId,
    status: "active",
    mobile: `0912${id.replace(/\D/g, "").padStart(7, "0").slice(-7)}`,
    email: `${username}@holding.example`,
    personnelCode: `P-${id.replace(/\D/g, "").padStart(5, "0")}`,
    managerId,
    projectIds,
  };
}

const users = [
  ...managerUsers.map((item) => {
    const senior = seniorUsers.find(([, , , , ids]) => ids.includes(item[0]));
    return makeUser(item, "مدیر پروژه", "dataContributor", senior?.[0] ?? "");
  }),
  ...financeUsers.map((item) => makeUser(item, "کارشناس مالی", "dataContributor", "u-senior-02")),
  ...seniorUsers.map(([id, firstName, lastName, username]) => makeUser([id, firstName, lastName, username, []], "مدیر ارشد", "dataApprover", "u-ceo-01")),
  makeUser(["u-ceo-01", "مریم", "احمدی", "ceo.ahmadi", []], "مدیرعامل", "executiveViewer", ""),
  makeUser(["u-hold-01", "حسین", "مرادی", "holding.moradi", ["PRJ-1403-001", "PRJ-1403-003", "PRJ-1403-006", "PRJ-1403-010"]], "مدیر هلدینگ", "holdingViewer", "u-ceo-01"),
  makeUser(["u-hold-02", "آزاده", "رستمی", "holding.rostami", ["PRJ-1403-002", "PRJ-1403-004", "PRJ-1403-005", "PRJ-1403-007", "PRJ-1403-008", "PRJ-1403-009"]], "مدیر هلدینگ", "holdingViewer", "u-ceo-01"),
  makeUser(["u-admin-01", "ادمین", "سامانه", "admin", projectsSeed.map(([id]) => id)], "ادمین سیستم", "admin", ""),
];

function makeSCurve(progress, spend, docs) {
  const plan = months.map((_, index) => Math.min(100, Math.round(((index + 1) / 12) * 100)));
  const actual = months.map((_, index) => (plan[index] <= progress + 8 ? Math.min(progress, Math.round(plan[index] * progress / 100 + index % 3)) : null));
  const documentProgress = months.map((_, index) => (actual[index] == null ? null : Math.min(100, Math.round(actual[index] + docs - progress))));
  const spent = months.map((_, index) => (actual[index] == null ? null : Math.min(spend, Math.round(plan[index] * spend / 100))));
  return {
    labels: months,
    datasets: [
      { label: "برنامه‌ای", data: plan, color: "#3b82f6" },
      { label: "پیشرفت واقعی", data: actual, color: "#059669" },
      { label: "پیشرفت مدارک", data: documentProgress, color: "#16a34a" },
      { label: "صرف شده", data: spent, color: "#f59e0b" },
      { label: "مالی", data: spent, color: "#8b5cf6" },
    ],
  };
}

function makeProject(seed, index) {
  const [id, name, status, client, clientType, costCenterCode, contractFinancialType, currencyType, rialBudget, currencyBudget, exchangeRate, progress, start, end] = seed;
  const manager = users.find((user) => user.title === "مدیر پروژه" && user.projectIds.includes(id));
  const equivalent = rialBudget + currencyBudget * exchangeRate;
  const spendPercent = Math.min(96, Math.max(7, progress + (index % 4) * 4 - 8));
  const spent = Math.round(equivalent * spendPercent / 100);
  const approved = Math.round(spent * 0.78);
  const paid = Math.round(approved * 0.82);
  const contractTotal = Math.round(equivalent * (1.04 + index * 0.012));
  const pendingContract = Math.round(contractTotal * (0.03 + (index % 3) * 0.01));
  const docs = Math.min(100, progress + 7 + (index % 3));

  return {
    id,
    name,
    status,
    clientType,
    client,
    manager: manager ? userFullName(manager) : "",
    managerUserId: manager?.id ?? "",
    costCenterCode,
    contractFinancialType,
    currencyType,
    dashboard: {
      budgetRows: [["بودجه ریالی", formatRial(rialBudget)], ["بودجه ارزی", currencyBudget ? formatCurrency(currencyBudget, currencyType || "دلار") : "0 دلار"], ["نرخ تبدیل", exchangeRate ? formatRial(exchangeRate) : "0 ریال"]],
      budgetEquivalent: ["معادل ریالی کل بودجه", formatRial(equivalent)],
      definedCosts: [["نفرساعت", (6200 + index * 1450).toLocaleString("en-US")], ["پیمانکاری", formatRial(equivalent * 0.24)], ["متریال، تست و سایر هزینه", formatRial(equivalent * 0.11)]],
      actualCosts: [["نفرساعت", Math.round((6200 + index * 1450) * spendPercent / 100).toLocaleString("en-US")], ["پیمانکاری", formatRial(equivalent * 0.24 * spendPercent / 100)], ["متریال، تست و سایر هزینه‌ها", formatRial(equivalent * 0.11 * spendPercent / 100)]],
      budgetRemaining: ["باقی‌مانده بودجه", formatRial(Math.max(0, equivalent - spent))],
      costRows: [["هزینه انجام شده کل", formatRial(spent)], ["صورت وضعیت‌های تایید شده", formatRial(approved)], ["صورت وضعیت‌های پرداخت شده", formatRial(paid)], ["مانده پرداخت", formatRial(approved - paid)]],
      contractRows: [["مبلغ کل قرارداد/متمم/الحاقیه‌ها", formatRial(contractTotal)], ["قرارداد/متمم/الحاقیه‌های بلاتکلیف", formatRial(pendingContract)], ["مبلغ کل دریافتی تا کنون", formatRial(paid)], ["مبلغ باقی‌مانده قرارداد", formatRial(Math.max(0, contractTotal - paid))]],
      projectInfo: [["کارفرما", client], ["کد پروژه", id], ["مدیر پروژه", manager ? userFullName(manager) : ""], ["تاریخ پایان برنامه‌ای", end], ["تاریخ شروع", start]],
      projectStatus: status,
      kpis: [
        { title: "CPI", value: (Math.max(0.78, Math.min(1.08, 1.02 - spendPercent / 500))).toFixed(2), percent: Math.round(Math.max(78, Math.min(108, 102 - spendPercent / 5))), color: "#059669" },
        { title: "SPI", value: (Math.max(0.72, Math.min(1.05, progress / Math.max(1, progress + 6)))).toFixed(2), percent: Math.round(Math.max(72, Math.min(105, progress / Math.max(1, progress + 6) * 100))), color: "#3b82f6" },
        { title: "مالی", value: (spendPercent / 100).toFixed(2), percent: spendPercent, color: "#16a34a" },
      ],
      progress: { percent: progress, subtitle: "پیشرفت کل فیزیکی پروژه", stats: [{ label: "مدارک", value: `${docs}٪`, highlight: true }, { label: "صرف شده", value: `${spendPercent}٪` }, { label: "برنامه", value: `${Math.min(100, progress + 8)}٪` }] },
      costToBudgetChart: { labels: ["هزینه شده", "باقی‌مانده"], data: [spendPercent, 100 - spendPercent], colors: ["#ef4444", "#e5e7eb"] },
      budgetUsageChart: { labels: ["مصرف شده", "باقی‌مانده"], data: [spendPercent, 100 - spendPercent], colors: ["#0ea5e9", "#e5e7eb"] },
      sCurveChart: makeSCurve(progress, spendPercent, docs),
    },
  };
}

const projects = projectsSeed.map(makeProject);
const clientTypesByClient = Object.fromEntries(projects.map((project) => [project.client, project.clientType]));
const projectDataOwners = projects.flatMap((project) => {
  const manager = users.find((user) => user.id === project.managerUserId);
  const finance = users.find((user) => user.title === "کارشناس مالی" && user.projectIds.includes(project.id));
  const approverUserId = manager?.managerId || "u-senior-01";
  return [
    { projectId: project.id, dataSection: "general", userId: manager?.id ?? "", approverUserId },
    { projectId: project.id, dataSection: "progress", userId: manager?.id ?? "", approverUserId },
    { projectId: project.id, dataSection: "financial", userId: finance?.id ?? manager?.id ?? "", approverUserId },
    { projectId: project.id, dataSection: "contract", userId: manager?.id ?? "", approverUserId },
  ];
});

const data = {
  sidebarItems: [
    { id: "projects", label: "پروژه‌ها", icon: "folder", active: true },
    { id: "documents", label: "مدارک", icon: "document" },
    { id: "human-resources", label: "منابع انسانی", icon: "users" },
    { id: "legal", label: "حقوقی", icon: "scale" },
    { id: "financial", label: "مالی", icon: "wallet" },
    { id: "productivity", label: "بهره‌وری", icon: "trend" },
    { id: "settings", label: "تنظیمات", icon: "settings" },
    { id: "profile", label: "پروفایل", icon: "user" },
  ],
  preferences: { theme: "light" },
  bugReports: [],
  filters: {
    filterGroups: [
      { id: "projects", label: "پروژه‌ها", options: projects.map((project) => project.name) },
      { id: "status", label: "وضعیت پروژه", options: ["در حال اجرا", "متوقف شده", "تکمیل شده", "در انتظار تایید"] },
      { id: "clientType", label: "نوع کارفرما", options: ["داخل هلدینگ", "خارج هلدینگ", "کارفرما ندارد"] },
      { id: "client", label: "کارفرما", options: projects.map((project) => project.client) },
    ],
    projectManagers: users.filter((user) => user.title === "مدیر پروژه").map(userFullName),
    costCenterCodes: projects.map((project) => project.costCenterCode),
    monthOptions: months,
    clientTypesByClient,
  },
  accessControl: {
    roles,
    users,
    jobTitles: ["مدیر پروژه", "کارشناس مالی", "مدیر ارشد", "مدیرعامل", "مدیر هلدینگ", "ادمین سیستم", "کارشناس قراردادها", "کارشناس PMO"],
    dataOwners: projectDataOwners,
  },
  projects,
};

fs.writeFileSync("src/data/dashboard.public.json", `${JSON.stringify(data, null, 2)}\n`, "utf8");
console.log(`Rebuilt dashboard.public.json with ${projects.length} projects, ${users.length} users and ${projectDataOwners.length} data-owner records.`);
