# Merry Christmas, Celia · 3D 贺卡

- 紫色版：https://barryallen04.github.io/merry-christmas/
- 蓝色版（带手势）：https://barryallen04.github.io/merry-christmas/blue/

```
index.html
main.js        所有文字、照片列表、音乐设置都在顶部的 CONFIG 里
style.css
photos/        01.jpg – 19.jpg
music/bgm.mp3  All I Want for Christmas Is You
```

## 发布到 GitHub Pages（推荐）

1. 登录 github.com，右上角「+」→「New repository」。名字随便起，例如 `xmas-card`，选 **Public**，点「Create repository」。
2. 在新仓库页面点「uploading an existing file」（或「Add file」→「Upload files」）。
3. 打开解压后的 xmas-card 文件夹，**全选里面的所有东西**（index.html、main.js、style.css、README.md、photos、music），一起拖进网页，点「Commit changes」。
   注意：index.html 必须在仓库最外层，不要把整个 xmas-card 文件夹套一层拖进去。
4. 仓库里点「Settings」→ 左侧「Pages」→「Build and deployment」下 Source 选「Deploy from a branch」，Branch 选 `main`、文件夹选 `/ (root)`，点「Save」。
5. 等一两分钟，刷新这个页面，顶部会出现网址，形如 `https://你的用户名.github.io/xmas-card/`。
6. 先自己用 Chrome 打开检查一遍，再把链接发给对方。

以后要改文字或换照片：在仓库里上传同名文件覆盖，一两分钟后网页自动更新。

注意：免费账号的 GitHub Pages 需要公开仓库，知道仓库地址的人都能看到里面的照片和音乐文件。

## 改文字、加日期

都在 `main.js` 最上面的 `CONFIG` 里改。照片日期写在对应那行，例如：

```js
{ src: 'photos/06.jpg', date: '2024.12.20' },
```

留空则拍立得底边不写字。想加照片就放进 photos/ 并多写一行；某个文件找不到时，那个位置会显示渐变色的空白拍立得。

## 本地预览

浏览器不允许双击打开的网页读取 photos/ 里的图片，所以本地预览请在这个文件夹里运行：

```bash
python -m http.server 8000
```

然后用 Chrome 打开 http://localhost:8000 。

## 其他说明

- 按电脑浏览器设计，手机上打开排版不完整。
- three.js 从 cdn.jsdelivr.net 加载，字体来自 Google Fonts，打开网页需要联网。
- 浏览器要求用户先点一下页面才能放声音，所以音乐在点火漆印的那一下开始。
- 页面上的「+ 添加照片」只存在当前这台电脑的这个浏览器里，别人打开看不到。
