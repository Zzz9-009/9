/**
 * 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
 * 功能：运营后台的数据访问层，负责关卡、公告、奖励配置与操作记录的 SQL
 */
const { wzx_pool } = require("../config/db");

// 功能：把数据库行转成前端使用的关卡对象
const wzx_toLevel = (wzx_row) => ({
  id: wzx_row.id,
  icon: wzx_row.icon,
  name: wzx_row.name,
  total: Number(wzx_row.total),
  status: wzx_row.status
});

// 功能：把数据库行转成前端使用的公告对象，createdAt 保持毫秒时间戳
const wzx_toNotice = (wzx_row) => ({
  id: wzx_row.id,
  title: wzx_row.title,
  content: wzx_row.content,
  top: Boolean(wzx_row.top),
  createdAt: Number(wzx_row.created_at)
});

// 功能：把数据库行转成前端使用的奖励配置对象
const wzx_toReward = (wzx_row) => ({
  passCoin: Number(wzx_row.pass_coin),
  passStar: Number(wzx_row.pass_star),
  signCoin: Number(wzx_row.sign_coin)
});

/* ================= 关卡 ================= */

// 功能：查询全部关卡，新增的排在前面
async function wzx_listLevels() {
  const [wzx_rows] = await wzx_pool.query(
    "SELECT id, icon, name, total, status FROM wzx_admin_levels ORDER BY create_time DESC, id DESC"
  );
  return wzx_rows.map(wzx_toLevel);
}

// 功能：按 id 查询单个关卡，不存在时返回 null
async function wzx_findLevel(wzx_id) {
  const [wzx_rows] = await wzx_pool.query(
    "SELECT id, icon, name, total, status FROM wzx_admin_levels WHERE id = ? LIMIT 1",
    [wzx_id]
  );
  return wzx_rows.length ? wzx_toLevel(wzx_rows[0]) : null;
}

// 功能：新增关卡
async function wzx_createLevel(wzx_level) {
  await wzx_pool.query(
    "INSERT INTO wzx_admin_levels (id, icon, name, total, status) VALUES (?, ?, ?, ?, ?)",
    [wzx_level.id, wzx_level.icon, wzx_level.name, wzx_level.total, wzx_level.status]
  );
  return wzx_findLevel(wzx_level.id);
}

// 功能：按 id 修改关卡，返回修改后的数据
async function wzx_updateLevel(wzx_id, wzx_level) {
  const [wzx_result] = await wzx_pool.query(
    "UPDATE wzx_admin_levels SET icon = ?, name = ?, total = ?, status = ? WHERE id = ?",
    [wzx_level.icon, wzx_level.name, wzx_level.total, wzx_level.status, wzx_id]
  );
  if (!wzx_result.affectedRows) return null;
  return wzx_findLevel(wzx_id);
}

// 功能：按 id 删除关卡，返回是否删除成功
async function wzx_deleteLevel(wzx_id) {
  const [wzx_result] = await wzx_pool.query("DELETE FROM wzx_admin_levels WHERE id = ?", [wzx_id]);
  return wzx_result.affectedRows > 0;
}

/* ================= 公告 ================= */

// 功能：查询全部公告，置顶优先、时间倒序
async function wzx_listNotices() {
  const [wzx_rows] = await wzx_pool.query(
    "SELECT id, title, content, top, created_at FROM wzx_admin_notices ORDER BY top DESC, created_at DESC"
  );
  return wzx_rows.map(wzx_toNotice);
}

// 功能：按 id 查询单条公告，不存在时返回 null
async function wzx_findNotice(wzx_id) {
  const [wzx_rows] = await wzx_pool.query(
    "SELECT id, title, content, top, created_at FROM wzx_admin_notices WHERE id = ? LIMIT 1",
    [wzx_id]
  );
  return wzx_rows.length ? wzx_toNotice(wzx_rows[0]) : null;
}

// 功能：发布公告
async function wzx_createNotice(wzx_notice) {
  await wzx_pool.query(
    "INSERT INTO wzx_admin_notices (id, title, content, top, created_at) VALUES (?, ?, ?, ?, ?)",
    [wzx_notice.id, wzx_notice.title, wzx_notice.content, wzx_notice.top ? 1 : 0, wzx_notice.createdAt]
  );
  return wzx_findNotice(wzx_notice.id);
}

// 功能：修改公告标题、内容与置顶状态
async function wzx_updateNotice(wzx_id, wzx_notice) {
  const [wzx_result] = await wzx_pool.query(
    "UPDATE wzx_admin_notices SET title = ?, content = ?, top = ? WHERE id = ?",
    [wzx_notice.title, wzx_notice.content, wzx_notice.top ? 1 : 0, wzx_id]
  );
  if (!wzx_result.affectedRows) return null;
  return wzx_findNotice(wzx_id);
}

// 功能：只切换公告的置顶状态
async function wzx_updateNoticeTop(wzx_id, wzx_top) {
  const [wzx_result] = await wzx_pool.query(
    "UPDATE wzx_admin_notices SET top = ? WHERE id = ?",
    [wzx_top ? 1 : 0, wzx_id]
  );
  if (!wzx_result.affectedRows) return null;
  return wzx_findNotice(wzx_id);
}

// 功能：删除公告
async function wzx_deleteNotice(wzx_id) {
  const [wzx_result] = await wzx_pool.query("DELETE FROM wzx_admin_notices WHERE id = ?", [wzx_id]);
  return wzx_result.affectedRows > 0;
}

/* ================= 奖励配置 ================= */

// 功能：读取奖励配置，没有记录时返回默认值
async function wzx_getRewards() {
  const [wzx_rows] = await wzx_pool.query(
    "SELECT pass_coin, pass_star, sign_coin FROM wzx_admin_rewards WHERE id = 1 LIMIT 1"
  );
  if (!wzx_rows.length) return { passCoin: 20, passStar: 3, signCoin: 10 };
  return wzx_toReward(wzx_rows[0]);
}

// 功能：保存奖励配置（单行覆盖写入）
async function wzx_saveRewards(wzx_rewards) {
  await wzx_pool.query(
    "INSERT INTO wzx_admin_rewards (id, pass_coin, pass_star, sign_coin) VALUES (1, ?, ?, ?) " +
      "ON DUPLICATE KEY UPDATE pass_coin = VALUES(pass_coin), pass_star = VALUES(pass_star), sign_coin = VALUES(sign_coin)",
    [wzx_rewards.passCoin, wzx_rewards.passStar, wzx_rewards.signCoin]
  );
  return wzx_getRewards();
}

/* ================= 操作记录 ================= */

// 功能：写入一条增删改操作记录
async function wzx_addLog(wzx_log) {
  await wzx_pool.query(
    "INSERT INTO wzx_admin_logs (entity, action, target_id, summary) VALUES (?, ?, ?, ?)",
    [wzx_log.entity, wzx_log.action, wzx_log.targetId || "", wzx_log.summary || ""]
  );
}

// 功能：按时间倒序读取最近的操作记录
async function wzx_listLogs(wzx_limit) {
  const wzx_count = Math.max(1, Math.min(50, Number.parseInt(wzx_limit, 10) || 20));
  const [wzx_rows] = await wzx_pool.query(
    "SELECT id, entity, action, target_id, summary, DATE_FORMAT(create_time, '%Y-%m-%d %H:%i:%s') AS create_time " +
      "FROM wzx_admin_logs ORDER BY id DESC LIMIT " + wzx_count
  );
  return wzx_rows.map((wzx_row) => ({
    id: Number(wzx_row.id),
    entity: wzx_row.entity,
    action: wzx_row.action,
    targetId: wzx_row.target_id,
    summary: wzx_row.summary,
    createdAt: wzx_row.create_time
  }));
}

/* ================= 一键恢复默认 ================= */

// 功能：清空三张业务表并写回示例数据，操作记录表保留
async function wzx_resetAll(wzx_seed) {
  const wzx_conn = await wzx_pool.getConnection();
  try {
    await wzx_conn.beginTransaction();
    await wzx_conn.query("DELETE FROM wzx_admin_levels");
    await wzx_conn.query("DELETE FROM wzx_admin_notices");
    await wzx_conn.query("DELETE FROM wzx_admin_rewards");
    for (const wzx_level of wzx_seed.levels) {
      await wzx_conn.query(
        "INSERT INTO wzx_admin_levels (id, icon, name, total, status) VALUES (?, ?, ?, ?, ?)",
        [wzx_level.id, wzx_level.icon, wzx_level.name, wzx_level.total, wzx_level.status]
      );
    }
    for (const wzx_notice of wzx_seed.notices) {
      await wzx_conn.query(
        "INSERT INTO wzx_admin_notices (id, title, content, top, created_at) VALUES (?, ?, ?, ?, ?)",
        [wzx_notice.id, wzx_notice.title, wzx_notice.content, wzx_notice.top ? 1 : 0, wzx_notice.createdAt]
      );
    }
    await wzx_conn.query(
      "INSERT INTO wzx_admin_rewards (id, pass_coin, pass_star, sign_coin) VALUES (1, ?, ?, ?)",
      [wzx_seed.rewards.passCoin, wzx_seed.rewards.passStar, wzx_seed.rewards.signCoin]
    );
    await wzx_conn.commit();
  } catch (wzx_error) {
    await wzx_conn.rollback();
    throw wzx_error;
  } finally {
    wzx_conn.release();
  }
}

module.exports = {
  wzx_listLevels,
  wzx_findLevel,
  wzx_createLevel,
  wzx_updateLevel,
  wzx_deleteLevel,
  wzx_listNotices,
  wzx_findNotice,
  wzx_createNotice,
  wzx_updateNotice,
  wzx_updateNoticeTop,
  wzx_deleteNotice,
  wzx_getRewards,
  wzx_saveRewards,
  wzx_addLog,
  wzx_listLogs,
  wzx_resetAll
};
