/**
 * 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
 * 功能：运营后台接口控制器，负责参数校验、调用数据层并记录每次增删改
 */
const wzx_model = require("../models/adminModel");
const { wzx_ok, wzx_fail } = require("../utils/result");

// 功能：生成不会与现有记录重复的短 id
const wzx_newId = (wzx_prefix) =>
  wzx_prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// 功能：统一处理数据库异常，返回可读的失败信息
const wzx_onError = (wzx_res, wzx_scope, wzx_error) => {
  console.error("[api/admin/" + wzx_scope + "] 失败：", wzx_error.message);
  wzx_fail(wzx_res, "数据库操作失败：" + wzx_error.message, 5001);
};

// 功能：校验并整理关卡表单数据
const wzx_readLevelBody = (wzx_body) => {
  const wzx_name = String(wzx_body.name || "").trim();
  const wzx_icon = String(wzx_body.icon || "").trim() || "🪐";
  const wzx_total = Number.parseInt(wzx_body.total, 10);
  const wzx_status = wzx_body.status === "live" ? "live" : "draft";

  if (!wzx_name) return { error: "请填写星球名称" };
  if (wzx_name.length > 12) return { error: "星球名称最多 12 个字" };
  if (!Number.isFinite(wzx_total) || wzx_total < 1 || wzx_total > 99) {
    return { error: "关卡数需要是 1—99 的整数" };
  }
  return { value: { name: wzx_name, icon: Array.from(wzx_icon).slice(0, 2).join(""), total: wzx_total, status: wzx_status } };
};

// 功能：校验并整理公告表单数据
const wzx_readNoticeBody = (wzx_body) => {
  const wzx_title = String(wzx_body.title || "").trim();
  const wzx_content = String(wzx_body.content || "").trim();
  const wzx_top = wzx_body.top === true || wzx_body.top === 1 || wzx_body.top === "1";

  if (!wzx_title) return { error: "请填写公告标题" };
  if (wzx_title.length > 30) return { error: "公告标题最多 30 个字" };
  if (!wzx_content) return { error: "请填写公告内容" };
  if (wzx_content.length > 200) return { error: "公告内容最多 200 个字" };
  return { value: { title: wzx_title, content: wzx_content, top: wzx_top } };
};

// 功能：把关卡数据拼成操作记录里的可读摘要
const wzx_levelSummary = (wzx_level) =>
  "「" + wzx_level.name + "」" + wzx_level.icon + " · " + wzx_level.total + " 关 · " +
  (wzx_level.status === "live" ? "开放中" : "准备中");

/* ================= 健康检查 ================= */

// 功能：GET /api/health，确认服务与数据库都可用
async function wzx_health(wzx_req, wzx_res) {
  try {
    const wzx_rewards = await wzx_model.wzx_getRewards();
    wzx_ok(wzx_res, {
      service: "羊了个羊运营后台后端",
      port: wzx_req.socket.localPort,
      database: "wzx_planet",
      databaseReady: Boolean(wzx_rewards),
      time: new Date().toISOString()
    }, "ok");
  } catch (wzx_error) {
    wzx_fail(wzx_res, "数据库未就绪：" + wzx_error.message, 5002);
  }
}

/* ================= 关卡 ================= */

// 功能：GET /api/admin/levels，返回全部关卡
async function wzx_getLevels(wzx_req, wzx_res) {
  try {
    wzx_ok(wzx_res, await wzx_model.wzx_listLevels());
  } catch (wzx_error) {
    wzx_onError(wzx_res, "levels", wzx_error);
  }
}

// 功能：POST /api/admin/levels，新增关卡并记录操作
async function wzx_addLevel(wzx_req, wzx_res) {
  const wzx_checked = wzx_readLevelBody(wzx_req.body || {});
  if (wzx_checked.error) return wzx_fail(wzx_res, wzx_checked.error, 4001);

  try {
    const wzx_level = await wzx_model.wzx_createLevel(Object.assign({ id: wzx_newId("lv") }, wzx_checked.value));
    await wzx_model.wzx_addLog({
      entity: "level",
      action: "create",
      targetId: wzx_level.id,
      summary: "新增关卡" + wzx_levelSummary(wzx_level)
    });
    wzx_ok(wzx_res, wzx_level, "已新增关卡");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "levels", wzx_error);
  }
}

// 功能：PUT /api/admin/levels/:id，修改关卡并记录操作
async function wzx_editLevel(wzx_req, wzx_res) {
  const wzx_checked = wzx_readLevelBody(wzx_req.body || {});
  if (wzx_checked.error) return wzx_fail(wzx_res, wzx_checked.error, 4001);

  try {
    const wzx_level = await wzx_model.wzx_updateLevel(wzx_req.params.id, wzx_checked.value);
    if (!wzx_level) return wzx_fail(wzx_res, "这条关卡已不存在，请刷新后重试", 4004);
    await wzx_model.wzx_addLog({
      entity: "level",
      action: "update",
      targetId: wzx_level.id,
      summary: "修改关卡" + wzx_levelSummary(wzx_level)
    });
    wzx_ok(wzx_res, wzx_level, "已保存修改");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "levels", wzx_error);
  }
}

// 功能：DELETE /api/admin/levels/:id，删除关卡并记录操作
async function wzx_removeLevel(wzx_req, wzx_res) {
  try {
    const wzx_exist = await wzx_model.wzx_findLevel(wzx_req.params.id);
    if (!wzx_exist) return wzx_fail(wzx_res, "这条关卡已不存在，请刷新后重试", 4004);

    await wzx_model.wzx_deleteLevel(wzx_req.params.id);
    await wzx_model.wzx_addLog({
      entity: "level",
      action: "delete",
      targetId: wzx_exist.id,
      summary: "删除关卡" + wzx_levelSummary(wzx_exist)
    });
    wzx_ok(wzx_res, { id: wzx_exist.id }, "关卡已删除");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "levels", wzx_error);
  }
}

/* ================= 公告 ================= */

// 功能：GET /api/admin/notices，返回全部公告
async function wzx_getNotices(wzx_req, wzx_res) {
  try {
    wzx_ok(wzx_res, await wzx_model.wzx_listNotices());
  } catch (wzx_error) {
    wzx_onError(wzx_res, "notices", wzx_error);
  }
}

// 功能：POST /api/admin/notices，发布公告并记录操作
async function wzx_addNotice(wzx_req, wzx_res) {
  const wzx_checked = wzx_readNoticeBody(wzx_req.body || {});
  if (wzx_checked.error) return wzx_fail(wzx_res, wzx_checked.error, 4001);

  try {
    const wzx_notice = await wzx_model.wzx_createNotice(
      Object.assign({ id: wzx_newId("nt"), createdAt: Date.now() }, wzx_checked.value)
    );
    await wzx_model.wzx_addLog({
      entity: "notice",
      action: "create",
      targetId: wzx_notice.id,
      summary: "发布公告「" + wzx_notice.title + "」" + (wzx_notice.top ? "（置顶）" : "")
    });
    wzx_ok(wzx_res, wzx_notice, "公告已发布");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "notices", wzx_error);
  }
}

// 功能：PUT /api/admin/notices/:id，修改公告并记录操作
async function wzx_editNotice(wzx_req, wzx_res) {
  const wzx_checked = wzx_readNoticeBody(wzx_req.body || {});
  if (wzx_checked.error) return wzx_fail(wzx_res, wzx_checked.error, 4001);

  try {
    const wzx_notice = await wzx_model.wzx_updateNotice(wzx_req.params.id, wzx_checked.value);
    if (!wzx_notice) return wzx_fail(wzx_res, "这条公告已不存在", 4004);
    await wzx_model.wzx_addLog({
      entity: "notice",
      action: "update",
      targetId: wzx_notice.id,
      summary: "修改公告「" + wzx_notice.title + "」" + (wzx_notice.top ? "（置顶）" : "")
    });
    wzx_ok(wzx_res, wzx_notice, "公告已更新");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "notices", wzx_error);
  }
}

// 功能：PATCH /api/admin/notices/:id/top，切换置顶并记录操作
async function wzx_switchNoticeTop(wzx_req, wzx_res) {
  try {
    const wzx_exist = await wzx_model.wzx_findNotice(wzx_req.params.id);
    if (!wzx_exist) return wzx_fail(wzx_res, "这条公告已不存在", 4004);

    const wzx_notice = await wzx_model.wzx_updateNoticeTop(wzx_exist.id, !wzx_exist.top);
    await wzx_model.wzx_addLog({
      entity: "notice",
      action: wzx_notice.top ? "top" : "untop",
      targetId: wzx_notice.id,
      summary: (wzx_notice.top ? "置顶公告「" : "取消置顶公告「") + wzx_notice.title + "」"
    });
    wzx_ok(wzx_res, wzx_notice, wzx_notice.top ? "已置顶" : "已取消置顶");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "notices", wzx_error);
  }
}

// 功能：DELETE /api/admin/notices/:id，删除公告并记录操作
async function wzx_removeNotice(wzx_req, wzx_res) {
  try {
    const wzx_exist = await wzx_model.wzx_findNotice(wzx_req.params.id);
    if (!wzx_exist) return wzx_fail(wzx_res, "这条公告已不存在", 4004);

    await wzx_model.wzx_deleteNotice(wzx_exist.id);
    await wzx_model.wzx_addLog({
      entity: "notice",
      action: "delete",
      targetId: wzx_exist.id,
      summary: "删除公告「" + wzx_exist.title + "」"
    });
    wzx_ok(wzx_res, { id: wzx_exist.id }, "公告已删除");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "notices", wzx_error);
  }
}

/* ================= 奖励配置 ================= */

// 功能：GET /api/admin/rewards，返回当前奖励配置
async function wzx_getRewards(wzx_req, wzx_res) {
  try {
    wzx_ok(wzx_res, await wzx_model.wzx_getRewards());
  } catch (wzx_error) {
    wzx_onError(wzx_res, "rewards", wzx_error);
  }
}

// 功能：PUT /api/admin/rewards，保存奖励配置并记录操作
async function wzx_putRewards(wzx_req, wzx_res) {
  const wzx_body = wzx_req.body || {};
  const wzx_values = [wzx_body.passCoin, wzx_body.passStar, wzx_body.signCoin].map((wzx_value) =>
    Number.parseInt(wzx_value, 10)
  );
  const wzx_valid = wzx_values.every((wzx_value) => Number.isFinite(wzx_value) && wzx_value >= 0 && wzx_value <= 999);
  if (!wzx_valid) return wzx_fail(wzx_res, "奖励需要是 0—999 的整数", 4001);

  try {
    const wzx_old = await wzx_model.wzx_getRewards();
    const wzx_rewards = await wzx_model.wzx_saveRewards({
      passCoin: wzx_values[0],
      passStar: wzx_values[1],
      signCoin: wzx_values[2]
    });
    await wzx_model.wzx_addLog({
      entity: "reward",
      action: "update",
      targetId: "reward-1",
      summary:
        "奖励配置 通关金币 " + wzx_old.passCoin + "→" + wzx_rewards.passCoin +
        "，通关星星 " + wzx_old.passStar + "→" + wzx_rewards.passStar +
        "，签到金币 " + wzx_old.signCoin + "→" + wzx_rewards.signCoin
    });
    wzx_ok(wzx_res, wzx_rewards, "奖励配置已生效");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "rewards", wzx_error);
  }
}

/* ================= 操作记录与重置 ================= */

// 功能：GET /api/admin/logs，返回最近的增删改记录
async function wzx_getLogs(wzx_req, wzx_res) {
  try {
    wzx_ok(wzx_res, await wzx_model.wzx_listLogs(wzx_req.query.limit));
  } catch (wzx_error) {
    wzx_onError(wzx_res, "logs", wzx_error);
  }
}

// 功能：POST /api/admin/reset，清空数据并恢复示例内容
async function wzx_reset(wzx_req, wzx_res) {
  try {
    await wzx_model.wzx_resetAll({
      levels: [
        { id: "lv-qingcao", icon: "🌱", name: "青草星球", total: 20, status: "live" },
        { id: "lv-paopao", icon: "🌊", name: "泡泡海星", total: 12, status: "draft" },
        { id: "lv-yunduo", icon: "☁️", name: "云朵牧场", total: 10, status: "draft" }
      ],
      notices: [
        {
          id: "nt-welcome",
          title: "星球试运营开始啦",
          content: "青草星球已开放 20 个关卡，通关可获得星球能量。",
          top: true,
          createdAt: Date.now()
        }
      ],
      rewards: { passCoin: 20, passStar: 3, signCoin: 10 }
    });
    await wzx_model.wzx_addLog({
      entity: "system",
      action: "reset",
      targetId: "all",
      summary: "清空数据并恢复默认示例内容"
    });
    wzx_ok(wzx_res, await wzx_model.wzx_listLevels(), "已恢复默认数据");
  } catch (wzx_error) {
    wzx_onError(wzx_res, "reset", wzx_error);
  }
}

module.exports = {
  wzx_health,
  wzx_getLevels,
  wzx_addLevel,
  wzx_editLevel,
  wzx_removeLevel,
  wzx_getNotices,
  wzx_addNotice,
  wzx_editNotice,
  wzx_switchNoticeTop,
  wzx_removeNotice,
  wzx_getRewards,
  wzx_putRewards,
  wzx_getLogs,
  wzx_reset
};
