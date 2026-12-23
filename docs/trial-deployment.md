
## 2026-12-20 试玩笔墨更新
Wynn 确定本次只更新公开试玩。保留原凭证、问卷奖励、北京时间元旦补充截止及共享预算。运行 `tools/trial-ink-migration.sql` 后，再运行 `tools/trial-ink-rollout.sql`。先只为独立验收凭证开启，确认实际请求和结算后再开启公告及新版笔墨；设置 `enabled=0,pilot=NULL` 可退回原线路，已结算的个人余额不变。不要通过公告截图或日志传递密钥。


## 供应商费用结算
先运行 `tools/trial-ink-migration.sql`，再发布计费程序。共享池使用供应商费用；玩家笔墨独立结算。请求开始时预留最大费用，结束时根据实际用量和模型报价结算；缺少上游用量时采用经账单校准的估值。十分钟未完成的预留自动归为中断估值。
- DeepSeek Flash 按官方报价、北京时间峰谷及缓存用量计算。
- DDTokens 按用量估算，定期以供应商账单核对；按供应商及北京时间自然日录入 `trial_pool_invoice_reconciliation`，核销已确认的差额。仅核对免费试玩请求，付费调用另计。
- `tools/trial-provider-reprice.sql` 可对历史缺失用量的已完结记录重新估值，已核销账单不重复计算。
