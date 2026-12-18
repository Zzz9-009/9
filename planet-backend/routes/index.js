/**
 * 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
 * 功能：接口路由，统一挂载在 /api 前缀下
 */
const express = require("express");
const wzx_admin = require("../controllers/adminController");

const wzx_router = express.Router();

wzx_router.get("/health", wzx_admin.wzx_health);

// 关卡：查询、新增、修改、删除
wzx_router.get("/admin/levels", wzx_admin.wzx_getLevels);
wzx_router.post("/admin/levels", wzx_admin.wzx_addLevel);
wzx_router.put("/admin/levels/:id", wzx_admin.wzx_editLevel);
wzx_router.delete("/admin/levels/:id", wzx_admin.wzx_removeLevel);

// 公告：查询、发布、修改、置顶切换、删除
wzx_router.get("/admin/notices", wzx_admin.wzx_getNotices);
wzx_router.post("/admin/notices", wzx_admin.wzx_addNotice);
wzx_router.put("/admin/notices/:id", wzx_admin.wzx_editNotice);
wzx_router.patch("/admin/notices/:id/top", wzx_admin.wzx_switchNoticeTop);
wzx_router.delete("/admin/notices/:id", wzx_admin.wzx_removeNotice);

// 奖励配置：查询与保存
wzx_router.get("/admin/rewards", wzx_admin.wzx_getRewards);
wzx_router.put("/admin/rewards", wzx_admin.wzx_putRewards);

// 增删改记录与一键恢复默认
wzx_router.get("/admin/logs", wzx_admin.wzx_getLogs);
wzx_router.post("/admin/reset", wzx_admin.wzx_reset);

module.exports = wzx_router;
