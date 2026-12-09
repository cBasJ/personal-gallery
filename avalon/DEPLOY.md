# 阿瓦隆自动部署

修改 main 分支的 avalon/ 或 .github/workflows/avalon.yml 会触发 Avalon ECS 工作流。PR 运行测试和构建。工作流也可以从 Actions 手动运行。

构建通过后，工作流把发布包写入 avalon-ecs-release 分支。发布后 GitHub Actions 通过 https://renyuz.cn/__deploy/avalon 通知成都 ECS 立即拉取。服务器使用 GitHub OIDC 验证仓库、工作流和分支，定时器每两分钟补查一次。正式入口为 https://renyuz.cn/avalon/。发布分支由工作流维护。

## 在服务器上配置

现有服务器使用 avalon-game.service，Node 位于 /opt/avalon-runtime，前后端文件位于 /opt/avalon-game。
将 scripts/deploy-ecs.sh 安装为 /usr/local/sbin/deploy-avalon，权限 755，所有者 root。
安装同目录的 service 和 timer，并安装根目录 scripts/ 中的 avalon-deploy.path、ecs-deploy-notify.service 和通知程序。通知程序安装在 /usr/local/libexec/deploy-notify.mjs，通过 Nginx 将 /__deploy/ 转发到 127.0.0.1:18889。然后运行：

```sh
systemctl daemon-reload
systemctl enable --now ecs-deploy-notify.service avalon-deploy.path avalon-deploy.timer
```

查看部署日志可运行 `journalctl -u avalon-deploy.service`。版本替换会短暂断开联机连接。发布保留 SQLite 数据库和会话密钥。服务未通过健康检查时会恢复上一版。
