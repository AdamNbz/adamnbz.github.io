# adamnbz.github.io

Website cá nhân chạy bằng Vite (vanilla JS), deploy lên GitHub Pages qua GitHub Actions.

```bash
npm install
npm run dev      # chạy local
npm test         # test parser CV và phần admin
npm run build    # build ra dist/
```

## Nội dung

Toàn bộ chữ trên site nằm trong `public/content.json`.

## Admin mode

1. Chọn **Admin** ở hộp thoại đầu trang và đăng nhập.
2. **Edit** để sửa trang đang xem. Ở trang CV có thể upload PDF để tự điền.
3. **Preview** để xem trước, **Apply changes** để commit vào nhánh `main`.

Apply cần một [fine-grained token](https://github.com/settings/personal-access-tokens/new):
chỉ chọn repo này, quyền **Contents: Read and write**. Site cập nhật sau khi workflow deploy chạy xong.

Sau khi Apply, nhớ `git pull` trước khi sửa code ở máy.

## Về bảo mật

Đây là site tĩnh và repo public: đăng nhập admin chỉ ẩn/hiện giao diện chỉnh sửa.
Thứ thật sự bảo vệ site là GitHub token, nên không chia sẻ và không commit token.
