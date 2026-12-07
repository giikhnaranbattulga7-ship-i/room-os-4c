import type { Requirements } from "./types";

export const TOOL_LABELS: Record<string, string> = {
  node: "Node.js", npm: "npm", git: "Git", eas: "Expo (EAS CLI)", python: "Python", vscode: "VS Code",
  android_studio: "Android Studio", java: "Java JDK", docker: "Docker",
};
export const TOOL_KEYS = Object.keys(TOOL_LABELS);

// Whitelisted fix actions. The agent only executes ids from this list.
export const ACTIONS: Record<string, { label: string; desc: string; power?: boolean }> = {
  rescan: { label: "Дахин шалгах", desc: "Суулгасан хэрэгслүүдийг дахин илрүүлнэ" },
  install_node: { label: "Node.js 22 LTS суулгах", desc: "winget / brew ашиглан Node.js LTS суулгана" },
  install_eas: { label: "Expo EAS CLI суулгах", desc: "npm i -g eas-cli" },
  clean_cache: { label: "Дискийн кэш цэвэрлэх", desc: "npm cache clean --force" },
  sleep: { label: "Унтраах (sleep)", desc: "Ашиглагдаагүй компьютерийг sleep горимд оруулна", power: true },
  wake: { label: "Сэрээх", desc: "Компьютерийг асаалттай гэж тэмдэглэнэ", power: true },
};
export const TOOL_FIX: Record<string, string> = { node: "install_node", npm: "install_node", eas: "install_eas" };

export const PRESETS: Record<string, Requirements> = {
  SWM231: {
    title: "SWM231 · Мобайл програм хөгжүүлэлт (React Native, Expo)", course: "SWM231",
    tools: [{ key: "node", min: "20.0.0" }, { key: "npm" }, { key: "git" }, { key: "eas" }, { key: "vscode" }],
    min_ram_gb: 8, min_disk_free_gb: 10, internet: true,
  },
  ISP324: {
    title: "ISP324 · Мэдээллийн системийн төсөл", course: "ISP324",
    tools: [{ key: "git" }, { key: "vscode" }, { key: "node", min: "18.0.0" }, { key: "python", min: "3.10" }],
    min_disk_free_gb: 5, internet: true,
  },
  DBM433: {
    title: "DBM433 · Өгөгдлийн сангийн удирдлага", course: "DBM433",
    tools: [{ key: "java", min: "17" }, { key: "python", min: "3.10" }, { key: "vscode" }, { key: "git" }],
    min_ram_gb: 8, min_disk_free_gb: 8,
  },
  ISM435: {
    title: "ISM435 · Мэдээллийн аюулгүй байдал", course: "ISM435",
    tools: [{ key: "python", min: "3.10" }, { key: "git" }, { key: "vscode" }],
    min_ram_gb: 8, internet: true, max_latency_ms: 150,
  },
};

export const STATS = [
  { value: "57%", text: "багш интернэт/Wi-Fi-ийн асуудлаас болж хичээл тасалдсан гэж хариулсан (№1 шалтгаан)", src: "Edurio 2026 · 2,831 багш" },
  { value: "45%", text: "нь проектор, дэлгэцийн холболтын доголдлоор хичээл тасалдсан", src: "Edurio 2026" },
  { value: "37 мин", text: "долоо хоногт багш техникийн зовлонд алддаг", src: "ASUS 2025 · 913 багш" },
  { value: "56%", text: "лабын компьютерийн цахилгаан ашиглагдаагүй асаалттай үед үрэгдсэн", src: "Humboldt State 2017" },
  { value: "45%", text: "хэмнэлт: 30 минутын автомат унтраалгаар", src: "Humboldt State 2017" },
];
