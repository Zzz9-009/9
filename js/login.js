/*
  姓名：王振旭 | 学号：24002120207 | 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
  功能：登录 / 注册页交互，表单校验、密码加盐哈希、登录态保持与退出登录
*/

const WZX_USER_KEY = "wzx_users";
const WZX_SESSION_KEY = "wzx_session";

// 功能：把字符串转成十六进制，便于存储盐值与哈希
function wzx_toHex(wzx_buffer) {
  return Array.prototype.map.call(new Uint8Array(wzx_buffer), function (wzx_byte) {
    return wzx_byte.toString(16).padStart(2, "0");
  }).join("");
}

// 功能：生成 16 字节随机盐；浏览器不支持 crypto 时退回时间戳随机串
function wzx_randomSalt() {
  if (window.crypto && window.crypto.getRandomValues) {
    const wzx_bytes = new Uint8Array(16);
    window.crypto.getRandomValues(wzx_bytes);
    return wzx_toHex(wzx_bytes);
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// 功能：用 SHA-256 计算“盐 + 密码”的哈希；非安全上下文时退回简单哈希（仅演示）
async function wzx_hashPassword(wzx_password, wzx_salt) {
  const wzx_text = wzx_salt + ":" + wzx_password;
  if (window.crypto && window.crypto.subtle) {
    const wzx_data = new TextEncoder().encode(wzx_text);
    const wzx_digest = await window.crypto.subtle.digest("SHA-256", wzx_data);
    return wzx_toHex(wzx_digest);
  }
  let wzx_hash = 2166136261;
  for (let wzx_i = 0; wzx_i < wzx_text.length; wzx_i += 1) {
    wzx_hash ^= wzx_text.charCodeAt(wzx_i);
    wzx_hash = Math.imul(wzx_hash, 16777619);
  }
  return "fallback-" + (wzx_hash >>> 0).toString(16);
}

// 功能：读取本地用户数组，数据损坏时按空数组处理
function wzx_readUsers() {
  try {
    const wzx_users = JSON.parse(localStorage.getItem(WZX_USER_KEY) || "[]");
    return Array.isArray(wzx_users) ? wzx_users : [];
  } catch (wzx_error) {
    return [];
  }
}

// 功能：把用户数组写回 localStorage
function wzx_saveUsers(wzx_users) {
  localStorage.setItem(WZX_USER_KEY, JSON.stringify(wzx_users));
}

// 功能：按手机号或昵称查找用户，昵称忽略大小写
function wzx_findUser(wzx_account) {
  const wzx_key = wzx_account.trim().toLowerCase();
  return wzx_readUsers().find(function (wzx_user) {
    return wzx_user.phone === wzx_account.trim() || wzx_user.nickname.toLowerCase() === wzx_key;
  }) || null;
}

// 功能：首次访问时写入演示账号（13800138000 / 123456）
async function wzx_seedDemoUser() {
  if (wzx_readUsers().length) {
    return;
  }
  const wzx_salt = wzx_randomSalt();
  const wzx_demo = {
    id: Date.now().toString(36),
    nickname: "星球牧羊人",
    phone: "13800138000",
    salt: wzx_salt,
    hash: await wzx_hashPassword("123456", wzx_salt),
    createdAt: new Date().toISOString()
  };
  wzx_saveUsers([wzx_demo]);
}

// 功能：生成登录 token，组合时间戳与随机串
function wzx_newToken() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

// 功能：写入登录态，remember 为真时有效期 30 天，否则 1 天
function wzx_saveSession(wzx_user, wzx_remember) {
  const wzx_days = wzx_remember ? 30 : 1;
  const wzx_session = {
    token: wzx_newToken(),
    nickname: wzx_user.nickname,
    phone: wzx_user.phone,
    loginAt: new Date().toISOString(),
    expiresAt: Date.now() + wzx_days * 24 * 60 * 60 * 1000
  };
  localStorage.setItem(WZX_SESSION_KEY, JSON.stringify(wzx_session));
  // 把昵称同步到星球个人中心，登录后“我的”页会直接显示
  localStorage.setItem("planetProfile-name", wzx_user.nickname);
  return wzx_session;
}

// 功能：读取并校验登录态，过期或损坏时清除并返回 null
function wzx_readSession() {
  try {
    const wzx_session = JSON.parse(localStorage.getItem(WZX_SESSION_KEY) || "null");
    if (!wzx_session || !wzx_session.token || !wzx_session.expiresAt) {
      return null;
    }
    if (Number(wzx_session.expiresAt) <= Date.now()) {
      localStorage.removeItem(WZX_SESSION_KEY);
      return null;
    }
    return wzx_session;
  } catch (wzx_error) {
    localStorage.removeItem(WZX_SESSION_KEY);
    return null;
  }
}

// 功能：在字段下方显示错误并标记输入框状态
function wzx_setError(wzx_inputId, wzx_errorId, wzx_message) {
  const wzx_input = document.getElementById(wzx_inputId);
  const wzx_error = document.getElementById(wzx_errorId);
  if (wzx_error) {
    wzx_error.textContent = wzx_message || "";
  }
  if (wzx_input) {
    if (wzx_message) {
      wzx_input.setAttribute("aria-invalid", "true");
    } else {
      wzx_input.removeAttribute("aria-invalid");
    }
  }
}

// 功能：清空登录表单的全部错误提示
function wzx_clearLoginErrors() {
  wzx_setError("wzx_loginAccount", "wzx_loginAccountError", "");
  wzx_setError("wzx_loginPassword", "wzx_loginPasswordError", "");
}

// 功能：清空注册表单的全部错误提示
function wzx_clearRegisterErrors() {
  wzx_setError("wzx_regName", "wzx_regNameError", "");
  wzx_setError("wzx_regPhone", "wzx_regPhoneError", "");
  wzx_setError("wzx_regPassword", "wzx_regPasswordError", "");
  wzx_setError("wzx_regConfirm", "wzx_regConfirmError", "");
  document.getElementById("wzx_agreeError").textContent = "";
}

// 功能：显示轻提示，2.4 秒后自动淡出
function wzx_toast(wzx_message, wzx_isError) {
  const wzx_old = document.querySelector(".wzx_toast");
  if (wzx_old) {
    wzx_old.remove();
  }
  const wzx_toast = document.createElement("div");
  wzx_toast.className = "wzx_toast" + (wzx_isError ? " is-error" : "");
  wzx_toast.setAttribute("role", "status");
  wzx_toast.textContent = wzx_message;
  document.body.appendChild(wzx_toast);
  requestAnimationFrame(function () {
    wzx_toast.classList.add("is-show");
  });
  setTimeout(function () {
    wzx_toast.classList.remove("is-show");
    setTimeout(function () {
      wzx_toast.remove();
    }, 260);
  }, 2400);
}

// 功能：切换登录 / 注册面板，并同步地址栏与无障碍状态
function wzx_setTab(wzx_tab) {
  const wzx_isRegister = wzx_tab === "register";
  document.querySelectorAll("[data-wzx-auth-tab]").forEach(function (wzx_button) {
    const wzx_active = wzx_button.getAttribute("data-wzx-auth-tab") === wzx_tab;
    wzx_button.classList.toggle("is-active", wzx_active);
    wzx_button.setAttribute("aria-selected", String(wzx_active));
  });
  document.getElementById("wzx_loginForm").classList.toggle("hidden", wzx_isRegister);
  document.getElementById("wzx_registerForm").classList.toggle("hidden", !wzx_isRegister);
  document.getElementById("wzx_authTitle").textContent = wzx_isRegister ? "注册牧羊人" : "登录星球";
  wzx_clearLoginErrors();
  wzx_clearRegisterErrors();
  try {
    const wzx_url = new URL(window.location.href);
    if (wzx_isRegister) {
      wzx_url.searchParams.set("tab", "register");
    } else {
      wzx_url.searchParams.delete("tab");
    }
    history.replaceState(null, "", wzx_url);
  } catch (wzx_error) {
    // file:// 等环境不支持时忽略，不影响表单使用
  }
}

// 功能：根据登录态切换“已登录面板”与表单，并填入昵称与有效期
function wzx_renderSession() {
  const wzx_session = wzx_readSession();
  const wzx_signed = document.getElementById("wzx_signedPanel");
  const wzx_tabs = document.querySelector(".wzx_auth-tabs");
  const wzx_loginForm = document.getElementById("wzx_loginForm");
  const wzx_registerForm = document.getElementById("wzx_registerForm");

  if (!wzx_session) {
    wzx_signed.classList.add("hidden");
    wzx_tabs.classList.remove("hidden");
    wzx_loginForm.classList.remove("hidden");
    return;
  }

  document.getElementById("wzx_signedName").textContent = "🐑 " + wzx_session.nickname;
  const wzx_date = new Date(wzx_session.expiresAt);
  document.getElementById("wzx_signedMeta").textContent =
    wzx_session.phone + " · 登录有效期至 " + wzx_date.toLocaleString("zh-CN", { hour12: false });
  wzx_signed.classList.remove("hidden");
  wzx_tabs.classList.add("hidden");
  wzx_loginForm.classList.add("hidden");
  wzx_registerForm.classList.add("hidden");
  document.getElementById("wzx_authTitle").textContent = "欢迎回来";
}

// 功能：登录成功后进入星球应用，支持 redirect 参数但只允许本目录 html 文件
function wzx_redirectAfterLogin() {
  let wzx_target = "planet-home.html";
  try {
    const wzx_redirect = new URLSearchParams(window.location.search).get("redirect");
    if (wzx_redirect && /^[A-Za-z0-9_-]+\.html$/.test(wzx_redirect)) {
      wzx_target = wzx_redirect;
    }
  } catch (wzx_error) {
    wzx_target = "planet-home.html";
  }
  setTimeout(function () {
    window.location.href = wzx_target;
  }, 900);
}

// 功能：提交登录，校验账号密码并比对加盐哈希
async function wzx_login(wzx_event) {
  wzx_event.preventDefault();
  wzx_clearLoginErrors();

  const wzx_account = document.getElementById("wzx_loginAccount").value.trim();
  const wzx_password = document.getElementById("wzx_loginPassword").value;
  let wzx_valid = true;

  if (!wzx_account) {
    wzx_setError("wzx_loginAccount", "wzx_loginAccountError", "请输入手机号或昵称");
    wzx_valid = false;
  }
  if (wzx_password.length < 6) {
    wzx_setError("wzx_loginPassword", "wzx_loginPasswordError", "密码至少 6 位");
    wzx_valid = false;
  }
  if (!wzx_valid) {
    return;
  }

  const wzx_user = wzx_findUser(wzx_account);
  const wzx_button = document.getElementById("wzx_loginBtn");
  wzx_button.disabled = true;
  wzx_button.textContent = "登录中…";

  try {
    const wzx_hash = wzx_user ? await wzx_hashPassword(wzx_password, wzx_user.salt) : "";
    if (!wzx_user || wzx_hash !== wzx_user.hash) {
      wzx_setError("wzx_loginPassword", "wzx_loginPasswordError", "账号或密码不正确");
      wzx_toast("账号或密码不正确", true);
      return;
    }

    wzx_saveSession(wzx_user, document.getElementById("wzx_remember").checked);
    wzx_renderSession();
    wzx_toast("登录成功，正在返回首页…");
    wzx_redirectAfterLogin();
  } finally {
    wzx_button.disabled = false;
    wzx_button.textContent = "登录";
  }
}

// 功能：提交注册，完成昵称、手机号、密码与协议校验后写入本地用户表
async function wzx_register(wzx_event) {
  wzx_event.preventDefault();
  wzx_clearRegisterErrors();

  const wzx_name = document.getElementById("wzx_regName").value.trim();
  const wzx_phone = document.getElementById("wzx_regPhone").value.trim();
  const wzx_password = document.getElementById("wzx_regPassword").value;
  const wzx_confirm = document.getElementById("wzx_regConfirm").value;
  const wzx_agree = document.getElementById("wzx_agree").checked;
  let wzx_valid = true;

  if (wzx_name.length < 2 || wzx_name.length > 12) {
    wzx_setError("wzx_regName", "wzx_regNameError", "昵称需要 2—12 个字符");
    wzx_valid = false;
  }
  if (!/^1[3-9]\d{9}$/.test(wzx_phone)) {
    wzx_setError("wzx_regPhone", "wzx_regPhoneError", "请输入正确的 11 位手机号");
    wzx_valid = false;
  }
  if (wzx_password.length < 6) {
    wzx_setError("wzx_regPassword", "wzx_regPasswordError", "密码至少 6 位");
    wzx_valid = false;
  }
  if (wzx_confirm !== wzx_password || !wzx_confirm) {
    wzx_setError("wzx_regConfirm", "wzx_regConfirmError", "两次输入的密码不一致");
    wzx_valid = false;
  }
  if (!wzx_agree) {
    document.getElementById("wzx_agreeError").textContent = "请先勾选同意账号说明";
    wzx_valid = false;
  }

  const wzx_users = wzx_readUsers();
  if (wzx_users.some(function (wzx_user) { return wzx_user.phone === wzx_phone; })) {
    wzx_setError("wzx_regPhone", "wzx_regPhoneError", "该手机号已经注册，可直接登录");
    wzx_valid = false;
  }
  if (wzx_users.some(function (wzx_user) { return wzx_user.nickname.toLowerCase() === wzx_name.toLowerCase(); })) {
    wzx_setError("wzx_regName", "wzx_regNameError", "该昵称已被使用，换一个试试");
    wzx_valid = false;
  }
  if (!wzx_valid) {
    return;
  }

  const wzx_button = document.getElementById("wzx_registerBtn");
  wzx_button.disabled = true;
  wzx_button.textContent = "注册中…";

  try {
    const wzx_salt = wzx_randomSalt();
    const wzx_user = {
      id: Date.now().toString(36),
      nickname: wzx_name,
      phone: wzx_phone,
      salt: wzx_salt,
      hash: await wzx_hashPassword(wzx_password, wzx_salt),
      createdAt: new Date().toISOString()
    };
    wzx_users.push(wzx_user);
    wzx_saveUsers(wzx_users);
    wzx_saveSession(wzx_user, true);
    wzx_renderSession();
    wzx_toast("注册成功，已自动登录");
    wzx_redirectAfterLogin();
  } finally {
    wzx_button.disabled = false;
    wzx_button.textContent = "注册并登录";
  }
}

// 功能：退出登录，清除 session 并回到登录表单
function wzx_logout() {
  localStorage.removeItem(WZX_SESSION_KEY);
  wzx_renderSession();
  wzx_setTab("login");
  wzx_toast("已退出登录");
}

// 功能：绑定 Tab、两个表单与退出按钮，并按地址栏恢复初始 Tab
async function wzx_init() {
  document.querySelectorAll("[data-wzx-auth-tab]").forEach(function (wzx_button) {
    wzx_button.addEventListener("click", function () {
      wzx_setTab(wzx_button.getAttribute("data-wzx-auth-tab"));
    });
  });
  document.getElementById("wzx_loginForm").addEventListener("submit", wzx_login);
  document.getElementById("wzx_registerForm").addEventListener("submit", wzx_register);
  document.getElementById("wzx_logoutBtn").addEventListener("click", wzx_logout);

  await wzx_seedDemoUser();
  wzx_renderSession();

  if (!wzx_readSession()) {
    let wzx_tab = "login";
    try {
      if (new URLSearchParams(window.location.search).get("tab") === "register") {
        wzx_tab = "register";
      }
    } catch (wzx_error) {
      wzx_tab = "login";
    }
    wzx_setTab(wzx_tab);
  }
}

wzx_init();
