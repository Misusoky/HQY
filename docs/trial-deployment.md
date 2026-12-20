
## 2026-12-20 试玩笔墨更新
Wynn 确定本次只更新公开试玩。保留原凭证、问卷奖励、北京时间元旦补充截止及共享预算。运行 `tools/trial-ink-migration.sql` 后，再运行 `tools/trial-ink-rollout.sql`。先只为独立验收凭证开启，确认实际请求和结算后再开启公告及新版笔墨；设置 `enabled=0,pilot=NULL` 可退回原线路，已结算的个人余额不变。不要通过公告截图或日志传递密钥。
