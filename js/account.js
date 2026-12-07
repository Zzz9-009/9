/*
  姓名：王振旭 | 学号：24002120207 | 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
  功能：设置页账号区，根据登录态显示昵称与手机号，并提供退出登录
*/

(function () {
    const WZX_SESSION_KEY = "wzx_session";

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

    // 功能：按登录态切换“未登录 / 已登录”面板并填入昵称与手机号
    function wzx_renderAccount() {
        const wzx_guest = document.getElementById("wzx_guestPanel");
        const wzx_signed = document.getElementById("wzx_signedPanel");
        if (!wzx_guest || !wzx_signed) {
            return;
        }
        const wzx_session = wzx_readSession();
        if (!wzx_session) {
            wzx_guest.classList.remove("hidden");
            wzx_signed.classList.add("hidden");
            return;
        }
        document.getElementById("wzx_signedName").textContent = wzx_session.nickname;
        document.getElementById("wzx_signedPhone").textContent = wzx_session.phone;
        wzx_guest.classList.add("hidden");
        wzx_signed.classList.remove("hidden");
    }

    // 功能：退出登录，清除登录态并回到未登录面板
    function wzx_logout() {
        localStorage.removeItem(WZX_SESSION_KEY);
        wzx_renderAccount();
    }

    // 功能：初始化账号区并绑定退出按钮
    function wzx_initAccount() {
        wzx_renderAccount();
        const wzx_logoutBtn = document.getElementById("wzx_settingsLogout");
        if (wzx_logoutBtn) {
            wzx_logoutBtn.addEventListener("click", wzx_logout);
        }
    }

    wzx_initAccount();
})();
