# Hướng Dẫn Cài Đặt GT Nav Pro Lên Huawei Watch GT 3 Pro

Bộ dự án gồm 2 phần kết nối trực tiếp với nhau qua **Huawei Wear Engine P2P (Bluetooth qua Huawei Health)**:

1. `huawei-gt3pro-watch/` — Ứng dụng màn hình tròn 466×466 AMOLED chạy trực tiếp trên **Huawei Watch GT 3 Pro** (HarmonyOS Lite Wearable `.hap`).
2. `android-companion/` — Ứng dụng Android trên điện thoại chứa bản đồ, định tuyến OpenStreetMap, giọng nói tiếng Việt và cầu nối **Huawei Wear Engine SDK** gửi từng ngã rẽ + lệnh rung lên đồng hồ.

---

## Bước 1: Đăng ký Huawei Wear Engine trên Huawei Developer
1. Đăng nhập [Huawei Developer Console](https://developer.huawei.com/) và vào mục **Wear Engine**.
2. Tạo ứng dụng mới với Package Name `com.gtnavpro.companion` và xin cấp quyền **Device Manager + P2P Communication**.
3. Tải file `wearengine.js` (cho Lite Wearable) và thay thế vào `huawei-gt3pro-watch/entry/src/main/js/default/common/wearEngine.js`.

## Bước 2: Build & Cài App Lên Huawei Watch GT 3 Pro
1. Mở thư mục `huawei-gt3pro-watch/` bằng **Huawei DevEco Studio** (hỗ trợ API 6 Lite Wearable).
2. Lấy chuỗi **SHA-256 fingerprint** của chứng chỉ ký app Android (`keytool -list -v -keystore ...`) và dán vào `PHONE_FINGERPRINT` trong `pages/index/index.js`.
3. Ký ứng dụng (Signing Configs) trong DevEco Studio và ghi lại **SHA-256 fingerprint của app đồng hồ**.
4. Build file `.hap` và cài lên **Huawei Watch GT 3 Pro** qua DevEco Studio / Huawei AppGallery (Test Track trong Huawei Health).

## Bước 3: Build & Cài App Cầu Nối Android
1. Xuất bản (Publish) ứng dụng web **GT Nav Pro** này để lấy đường dẫn HTTPS.
2. Mở thư mục `android-companion/` bằng **Android Studio**.
3. Trong `MainActivity.kt`, thay `APP_URL` bằng đường dẫn HTTPS vừa xuất bản.
4. Trong `GtWatchBridge.kt`, dán **SHA-256 fingerprint của app đồng hồ** vào `WATCH_FINGERPRINT`.
5. Build APK và cài lên điện thoại Android đã ghép nối với GT 3 Pro trong **Huawei Health**.

## Bước 4: Sử Dụng Thực Tế
1. Mở **GT Nav Pro** trên đồng hồ **Huawei Watch GT 3 Pro**.
2. Mở **GT Nav Pro** trên điện thoại Android → nhấn **Kết nối GT 3 Pro** để cấp quyền Wear Engine.
3. Tìm điểm đến hoặc nói bằng giọng nói tiếng Việt → lộ trình, mũi tên rẽ lớn, khoảng cách, ETA và rung cổ tay sẽ tự động đồng bộ tức thì lên đồng hồ!
