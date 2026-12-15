# PMQA7 — ระบบฐานข้อมูลตัวชี้วัด หมวด 7

ระบบเว็บแอปพลิเคชันสำหรับจัดการฐานข้อมูลตัวชี้วัด PMQA หมวด 7 พร้อมเครื่องมือสร้าง/แก้ไข Markdown ระบบ Login, Admin, Editor และ AI วิเคราะห์ความเสี่ยงจากฐานความรู้เอกสาร

## ความสามารถหลัก

1. คู่มือฐานข้อมูลและองค์ประกอบตัวชี้วัด 11 รายการ
2. โครงสร้าง 6 มิติ และ 27 กลุ่มตัวชี้วัด
3. ฟอร์ม Markdown สำหรับสร้าง/แก้ไขเอกสาร
4. ระบบ Login และสิทธิ์ Admin/Editor
5. Dashboard, การตรวจประเมิน, การมอบหมายงาน, การแจ้งเตือน และประวัติการแก้ไข
6. AI ค้นคืนหลักฐานจาก Vector Database และสร้างบทวิเคราะห์ความเสี่ยงพร้อมแหล่งอ้างอิง

## วิธีรันในเครื่อง

ต้องติดตั้ง Node.js 18+ และ Python 3

```bash
npm start
# หรือ
node server.js
```

จากนั้นเปิด `http://localhost:3000`

เมื่อสร้างฐานข้อมูลใหม่ครั้งแรก ให้กำหนด `PMQA_ADMIN_PASSWORD` และ `PMQA_EDITOR_PASSWORD` เป็นรหัสผ่านที่คาดเดายากและไม่ซ้ำกัน ฐานข้อมูลที่มีอยู่แล้วจะคงบัญชีเดิมไว้

## โครงสร้าง AI แบบแยกบริการ

- Render ทำหน้าที่ให้บริการเว็บไซต์และ API
- เครื่อง Pisit ทำหน้าที่ AI Server โดยใช้ Ollama: `llama3.2:3b` และ `qwen3-embedding:0.6b`
- Vector Database SQLite และเอกสารต้นฉบับยังเก็บอยู่บนเครื่อง AI ไม่ส่งขึ้น GitHub หรือ Render
- Render เรียก AI ผ่าน HTTPS Gateway ที่ต้องมี Bearer Token
- Gateway รับเฉพาะเส้นทาง Risk AI ที่กำหนด และผูกกับบัญชี/บทบาทที่ผ่านการ Login จาก PMQA7
- ห้ามเปิด Ollama API หรือ SQLite สู่ Internet โดยตรง

Environment variables สำหรับการเชื่อมต่อ AI:

- `PMQA_RISK_AI_REMOTE_URL`: HTTPS URL ของ AI Gateway เช่น `https://<host>/internal/ai-bridge`
- `PMQA_RISK_AI_REMOTE_TOKEN`: Secret token ที่ต้องตรงกับไฟล์ token บนเครื่อง AI

ห้าม Commit Token, API Key, รหัสผ่าน หรือไฟล์ `.env` ลง GitHub

## Deploy บน Render Free

Repository นี้มี `render.yaml` และ `Dockerfile` สำหรับสร้าง Web Service บน Render โดยใช้ Node.js และ Python runtime ใน Docker image

กำหนด Environment Variables ใน Render:

- `PMQA_SECRET`: สร้าง Secret แบบสุ่มอย่างน้อย 32 ตัวอักษร
- `PMQA_ADMIN_PASSWORD` และ `PMQA_EDITOR_PASSWORD`: รหัสผ่านตั้งต้นสำหรับฐานข้อมูลใหม่
- `PMQA_RISK_AI_REMOTE_URL` และ `PMQA_RISK_AI_REMOTE_TOKEN`: URL และ Token ของ AI Gateway

**ข้อจำกัดสำคัญของ Render Free**

- Web Service จะ Sleep เมื่อไม่มีการใช้งาน และคำขอแรกหลัง Sleep อาจต้องรอให้บริการเริ่มทำงาน
- แผน Free ไม่มี Persistent Disk; ข้อมูลในไฟล์ระบบของบริการอาจสูญหายเมื่อมีการ Deploy, Restart หรือสร้าง Instance ใหม่
- จึงควรใช้บริการ Free นี้เพื่อทดสอบเท่านั้น ไม่ควรใช้เก็บข้อมูล PMQA จริงที่ต้องคงอยู่ถาวร
- การใช้ AI ต้องอาศัยเครื่อง Pisit ที่เปิดอยู่และเชื่อมต่ออินเทอร์เน็ตตลอดเวลาที่ต้องการเรียก AI
- Quick Tunnel หรือ Tunnel ชั่วคราวเหมาะกับการทดสอบ ไม่ใช่ช่องทาง Production ระยะยาว

## การปกป้องข้อมูล

ไฟล์ต่อไปนี้ต้องไม่ถูกส่งขึ้น GitHub หรือ Docker image:

- `data/db.json`
- `risk-ai/data/*.sqlite3` และไฟล์ WAL/SHM
- เอกสาร Excel/Word ใน `ภาคผนวก ก แบบวิเคราะห์งาน 1-4`
- โฟลเดอร์สำรอง, `__pycache__`, `.env` และ Token

ไฟล์ `risk-ai/EXCLUDED_FILES.txt` คงรายการยกเว้น `แบบฟอร์ม 2-4 กตน.xlsx` ไว้ ห้ามลบหรือเปลี่ยนรายการนี้โดยไม่ได้รับอนุญาต

ก่อน Deploy หรือย้ายข้อมูลทุกครั้ง ให้สำรองฐานข้อมูลและตรวจสอบ Hash ก่อน/หลังดำเนินการ
