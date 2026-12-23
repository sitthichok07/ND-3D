# N3D — Print & Design | 3D Print Storefront & Admin System

ระบบเว็บไซต์ร้านขายสินค้า 3D Print พร้อมหน้าจัดการแอดมินรวมทุกช่องทาง (Web + Facebook + Instagram + LINE)

## วิธีเปิดใช้งานบนเครื่อง Windows

1. ดับเบิลคลิกไฟล์ **`start.bat`** หรือเปิด Terminal ในโฟลเดอร์โปรเจกต์แล้วรัน:
   ```powershell
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
2. เปิดเบราว์เซอร์ไปที่:
   - **หน้าร้านลูกค้า:** `http://127.0.0.1:8000`
   - **หน้าแอดมิน:** `http://127.0.0.1:8000/admin`
3. **รหัสผ่านแอดมินเริ่มต้น:** `123456` (แนะนำให้เข้าไปเปลี่ยนรหัสผ่านและตั้งค่า **LINE OA ID** กับ **PromptPay ID** ในแท็บ "ตั้งค่าร้านค้า" ทันทีหลังเข้าสู่ระบบ)

## คำสั่งทดสอบระบบ (Automated Tests)

```powershell
python -m unittest discover -s tests -v
```
