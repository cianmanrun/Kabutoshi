Bitswarm 前端本地归档
来源 https://bitswarm.fun/    2026-12-29 01:36 UTC

请先解压整包，安装 Python 3.10 或以上。无需 npm 或其他依赖。
Windows 双击 Start-BitSwarm.cmd 后浏览器会打开本地首页。在命令行用 python server.py --open 也可启动。
如果端口冲突，用 python server.py 43873 --open 改用另一端口。按 Ctrl+C 结束手动启动的服务。
请通过 HTTP 访问以加载模块、数据和字体。建议使用支持 WebGL 2 的浏览器。

http://127.0.0.1:43871/
http://127.0.0.1:43871/#swarms
http://127.0.0.1:43871/#odds
http://127.0.0.1:43871/#questions
http://127.0.0.1:43871/launch
http://127.0.0.1:43871/docs
http://127.0.0.1:43871/docs#privacy
http://127.0.0.1:43871/docs#terms
http://127.0.0.1:43871/s/house
http://127.0.0.1:43871/s/vs95rdrnpvfa

根目录是本地浏览版。site 文件夹保留抓取的公开前端原始文件、接口响应与图像格式信息，source-sha256.json 记录各文件摘要。
preview.png、mobile.png 为本机截图。browser-check.json 记录两种视口的 Chrome 检查结果。
首页的区块信息、矿群列表、各项目的统计数据均为归档快照，相对时间以抓取时为准。接口当时列出 1 个公开项目 CATSWARM，另保存站点自身的 house 页面。
本机服务只监听回环地址，不发送真实提交，不连接钱包或代币发行服务，不向原站提交挖矿份额。
启动表单可编辑、试算和预览。原站服务器、私有草稿、账户数据、外站与抓取后新增内容不在备份中。
外部网站仍为外部链接。所有原站素材和商标归各自权利人所有。
