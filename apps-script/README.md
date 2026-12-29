# Apps Script สำหรับซิงค์ชีตบ้านของเรา

โปรเจกต์นี้เป็นสคริปต์แบบสแตนด์อโลน ไม่ผูกกับไฟล์ชีตโดยตรง และเปิดชีตด้วยรหัสในค่าคงที่

อย่าใส่รหัสชีตหรือรหัสลับจริงลงในที่เก็บสาธารณะ ให้คัดลอกโฟลเดอร์นี้ไปไว้ในเครื่อง แล้วแทนที่ค่าก่อน `clasp push`

## สิ่งที่ต้องแทนก่อน Deploy

ใน `Code.gs` มีค่าคงที่ 2 ตัวใกล้ด้านบน:

1. `SPREADSHEET_ID`  
   แทน `REPLACE_WITH_SPREADSHEET_ID` ด้วยรหัสชีต  
   รหัสนี้อยู่ใน URL ของชีต: `https://docs.google.com/spreadsheets/d/<รหัสนี้>/edit`

2. `SYNC_SECRET_SHA256`  
   ตั้งรหัสลับของตัวเอง เช่น `baan-sync-2026` แล้วแทน `REPLACE_WITH_SHA256_OF_SYNC_SECRET` ด้วยค่าแฮช SHA-256 แบบ hex ตัวพิมพ์เล็ก

สร้างแฮช:

```bash
python3 -c "import hashlib;print(hashlib.sha256('รหัสลับของคุณ'.encode()).hexdigest())"
```

`appsscript.json` ตั้งค่าไว้แล้ว:

- timezone `Asia/Bangkok`
- สิทธิ์เฉพาะ `spreadsheets`
- เว็บแอป `executeAs: USER_DEPLOYING`
- `access: ANYONE_ANONYMOUS`

## Deploy ด้วย clasp

```bash
cd apps-script
clasp login
clasp create --type standalone --title "บ้านของเรา ซิงค์ชีต"
clasp push
clasp deploy --description "baan ledger sync"
```

จากนั้นเปิดโปรเจกต์ใน Apps Script แล้ว Deploy > New deployment > Web app  
Execute as: Me  
Who has access: Anyone  

คัดลอก Web app URL ที่ลงท้าย `/exec`

ถ้าแก้โค้ดภายหลัง ต้องสร้างเวอร์ชันใหม่ของ deployment

## รูปแบบรหัสเชื่อมต่อ

แอปไม่เปิดลิงก์ใน Safari เพราะแอปที่เพิ่มไว้หน้าโฮมของ iOS เก็บข้อมูลแยกจาก Safari  
ให้วางรหัสชุดเดียวในหน้า ตั้งค่า

รูปแบบ:

```text
BAAN1.<base64url ของ JSON {"v":1,"u":"<URL ที่ลงท้าย /exec>","s":"<รหัสลับตัวจริง ไม่ใช่แฮช>"}>
```

สร้างรหัส:

```bash
python3 - <<'PY'
import json,base64
url = "https://script.google.com/macros/s/XXXX/exec"
secret = "รหัสลับของคุณ"
raw = json.dumps({"v":1,"u":url,"s":secret}, separators=(",",":"), ensure_ascii=False)
b64 = base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")
print("BAAN1." + b64)
PY
```

นำรหัสที่ได้ไปวางในแอปทั้งบนไอโฟนและไอแพด

ชีตจะได้แท็บใหม่ชื่อ `รายรับจ่าย` และ `สรุปรายวัน`  
แท็บแม่แบบเดิมจะไม่ถูกแก้  
แท็บซ่อน `_baan_ledger` เก็บสถานะสำหรับซิงค์สองทาง  
รูปใบเสร็จและ Gemini key จะไม่ถูกส่งขึ้นชีต
