/**
 * 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
 * 功能：后端入口，配置跨域、JSON 解析、静态托管与接口路由
 */
const path = require("path");
const express = require("express");
const cors = require("cors");
const wzx_config = require("./config/env");
const wzx_router = require("./routes/index");

const wzx_app = express();
// 羊了个羊页面在项目根目录，直接用后端同源托管，避免 file:// 打开时的跨域问题
const wzx_root = path.join(__dirname, "..");

// 课程作业：开放全部跨域，方便前端本地联调
wzx_app.use(cors());
wzx_app.use(express.json());

// 功能：拦截后端源码、依赖与工具目录，避免通过静态服务下载到 .env 或大体积文件
const wzx_blocked = ["/planet-backend", "/fullstack-0207", "/.git", "/git", "/node", "/npm", "/tools", "/skils", "/db"];
wzx_app.use(function (wzx_req, wzx_res, wzx_next) {
  const wzx_path = wzx_req.path.toLowerCase();
  const wzx_hit = wzx_blocked.some(function (wzx_prefix) {
    return wzx_path === wzx_prefix || wzx_path.indexOf(wzx_prefix + "/") === 0;
  });
  if (wzx_hit) {
    wzx_res.status(403).json({ code: 4030, msg: "该目录不对外提供", data: null });
    return;
  }
  wzx_next();
});

// 静态资源：页面与样式由后端直接提供，端口与接口保持一致
wzx_app.use(express.static(wzx_root));

// 所有业务接口统一挂在 /api 下
wzx_app.use("/api", wzx_router);

// 未匹配的接口返回统一 JSON，避免前端拿到 HTML 报 Unexpected token '<'
wzx_app.use("/api", function (wzx_req, wzx_res) {
  wzx_res.status(404).json({ code: 4040, msg: "接口不存在：" + wzx_req.originalUrl, data: null });
});

// 功能：兜底异常转成 JSON，防止前端拿到 HTML 错误页
wzx_app.use(function (wzx_err, wzx_req, wzx_res, wzx_next) {
  if (!wzx_err) {
    wzx_next();
    return;
  }
  console.error("[server] 异常：", wzx_err.message);
  wzx_res.status(500).json({ code: 5000, msg: wzx_err.message || "服务器内部错误", data: null });
});

// 功能：启动服务并打印访问地址
function wzx_start() {
  wzx_app.listen(wzx_config.serverPort, function () {
    console.log("羊了个羊后端已启动：http://localhost:" + wzx_config.serverPort + "/planet-admin.html");
    console.log("健康检查：http://localhost:" + wzx_config.serverPort + "/api/health");
  });
}

wzx_start();
