# Room OS · ISMD 4C

> Хичээл эхлэхээс өмнө 4C танхимын компьютер бүр бэлэн эсэхийг AI 10 секундэд шалгаад, эвдэрсэнийг нь өөрөө засна.

ISMD Hackathon 2026 (СЭЗИС) төсөл.

## Боломжууд
- **Live агент** (`public/agent.js`, Node 18+, нэмэлт сангүй): 5 сек тутам CPU/RAM/диск/интернэт/хоосон хугацаа, Node/npm/Git/EAS/Python/VS Code/Java/Android Studio хувилбарыг илгээнэ.
- **Суудлын зураг** `/room/4C`: агент холбогдсон компьютер л харагдана. 10 минут heartbeat ирэхгүй бол нуугдана. Supabase Realtime-аар шууд өнгө солигдоно.
- **AI бэлэн байдлын шалгалт**: Gemini багшийн өгүүлбэрийг JSON шаардлага болгож, дүрмийн хөдөлгүүр PC бүрийг үнэлнэ.
- **Нэг товчоор засах**: зөвхөн whitelist командууд (rescan, install_eas, clean_cache, install_node*, sleep*, wake).
- **Эрчим хүч**: хоосон асаалттай PC × ватт × хугацаа → кВт·ц, ₮ (тооцоолол).
- **Зураг → тасалбар** `/report`: Gemini Vision ангилна.

## Агент ажиллуулах
```
curl -fsSL https://<domain>/agent.js -o agent.js && node agent.js --server https://<domain> --room 4C --seat 3 --token <ROOM_TOKEN>
```
`--allow-install` (Node суулгах), `--allow-power` (бодит sleep) тугуудгүй бол эдгээр үйлдэл аюулгүй горимд ажиллана.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DB_SECRET`, `GEMINI_API_KEY`, `AGENT_TOKEN`, `ADMIN_PIN`, (сонголт) `GEMINI_MODEL`.

Бичих бүх үйлдэл `app_write(secret, op, payload)` SECURITY DEFINER функцээр явна; anon зөвхөн уншина (RLS).

Хуучин демо компьютерууд өгөгдлийн санд үлдсэн бол `sql/remove_demo_pcs.sql`-ийг Supabase SQL editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад аюулгүй. `app_write`-ийг солихгүй.
