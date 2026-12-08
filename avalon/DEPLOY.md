# 阿瓦隆自动部署

完整源码位于 avalon/，public/avalon 为旧网页副本，不再用于本流水线。
main 分支的 avalon/ 变更触发测试、构建和部署；PR 仅测试构建。

首次配置（服务器 root）：
1. 创建专用 SSH 部署用户，将部署公钥放入其 ~/.ssh/authorized_keys。
2. 将 scripts/deploy-ecs.sh 安装为 /usr/local/sbin/deploy-avalon，root 所有、755 权限。
3. sudoers 仅授权部署用户免密执行 /usr/local/sbin/deploy-avalon。
4. GitHub 仓库 Settings > Secrets and variables > Actions 设置：
   AVALON_HOST=8.141.83.194，AVALON_USER=部署用户名，
   AVALON_SSH_KEY=部署私钥，AVALON_KNOWN_HOSTS=已核实的服务器 SSH 公钥记录。

已有 avalon.service、Nginx、Node 24 和 /etc/avalon.env 保持不变。
部署保留 /var/lib/avalon 数据库及 /etc/avalon.env；重启会短暂断开联机。
发布失败会尝试恢复覆盖前的文件；备份保留在 /opt/avalon-backup.*，需按容量管理。
密钥禁止提交到仓库。部署 SSH 用户能发布后端代码，应只授予可信维护者。
