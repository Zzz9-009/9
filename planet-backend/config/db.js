/**
 * 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
 * 功能：创建 MySQL 连接池，供运营后台的增删改查共用
 */
const mysql = require("mysql2/promise");
const wzx_config = require("./env");

// 业务查询统一使用连接池，减少反复握手
const wzx_pool = mysql.createPool({
  host: wzx_config.host,
  port: wzx_config.port,
  user: wzx_config.user,
  password: wzx_config.password,
  database: wzx_config.database,
  waitForConnections: true,
  connectionLimit: 8,
  charset: "utf8mb4"
});

module.exports = { wzx_pool };
