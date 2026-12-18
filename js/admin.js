/*
  作者：王振旭
  建立时间：2026-12-18
  使用大模型：DeepSeek-V4.1-Flash
  功能名称：星球运营后台的关卡、公告、奖励与玩家数据编辑（改动通过 8307 接口写入 MySQL）
*/
(() => {
    const WZX_USER_KEY = "wzx_users";
    // 页面由 8307 端口同源托管时走相对路径；用 Live Server 或 GitHub Pages 打开时连本机后端
    const WZX_API_BASE = location.port === "8307" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
        ? "/api"
        : "http://localhost:8307/api";

    // 关卡、公告、奖励三份数据统一放在内存里，渲染只读这里
    let wzx_levels = [];
    let wzx_notices = [];
    let wzx_rewards = { passCoin: 20, passStar: 3, signCoin: 10 };

    // 功能：安全读取 localStorage 中的 JSON，数据损坏时返回兜底值（玩家数据仍存本机）
    const wzx_readJson = (wzx_key, wzx_fallback) => {
        try {
            const wzx_raw = localStorage.getItem(wzx_key);
            if (!wzx_raw) return wzx_fallback;
            const wzx_value = JSON.parse(wzx_raw);
            return wzx_value === null || wzx_value === undefined ? wzx_fallback : wzx_value;
        } catch (wzx_error) {
            return wzx_fallback;
        }
    };

    // 功能：显示轻提示，1.8 秒后自动隐藏
    const wzx_toast = (wzx_message) => {
        let wzx_node = document.querySelector(".toast");
        if (!wzx_node) {
            wzx_node = document.createElement("div");
            wzx_node.className = "toast";
            wzx_node.setAttribute("role", "status");
            document.body.append(wzx_node);
        }
        wzx_node.textContent = wzx_message;
        wzx_node.classList.remove("hidden");
        window.clearTimeout(wzx_node.timer);
        wzx_node.timer = window.setTimeout(() => wzx_node.classList.add("hidden"), 2200);
    };

    // 功能：统一调用后端接口，code 不为 0 时抛出带后端提示的错误
    const wzx_request = async (wzx_path, wzx_method, wzx_body) => {
        const wzx_options = { method: wzx_method || "GET" };
        if (wzx_body !== undefined) {
            wzx_options.headers = { "Content-Type": "application/json" };
            wzx_options.body = JSON.stringify(wzx_body);
        }
        const wzx_response = await fetch(WZX_API_BASE + wzx_path, wzx_options);
        const wzx_payload = await wzx_response.json();
        if (!wzx_payload || wzx_payload.code !== 0) {
            throw new Error((wzx_payload && wzx_payload.msg) || "接口返回异常");
        }
        return wzx_payload;
    };

    // 功能：把接口异常翻译成用户能看懂的提示，连不上后端时提示先启动 8307
    const wzx_handleError = (wzx_error) => {
        const wzx_message = String(wzx_error && wzx_error.message ? wzx_error.message : wzx_error);
        const wzx_offline = wzx_error instanceof TypeError || /fetch|network|load failed/i.test(wzx_message);
        wzx_toast(wzx_offline ? "连不上后端 8307，请先在 planet-backend 目录启动服务" : wzx_message);
    };

    // 功能：创建一行可编辑数据，返回行元素（内容全部使用 textContent，避免注入）
    const wzx_createRow = (wzx_icon, wzx_title, wzx_desc, wzx_actions, wzx_extra) => {
        const wzx_row = document.createElement("div");
        wzx_row.className = "wzx-admin-item";

        const wzx_iconNode = document.createElement("span");
        wzx_iconNode.className = "planet-icon";
        wzx_iconNode.textContent = wzx_icon;

        const wzx_main = document.createElement("div");
        wzx_main.className = "wzx-admin-main";
        const wzx_strong = document.createElement("strong");
        wzx_strong.textContent = wzx_title;
        const wzx_descNode = document.createElement("p");
        wzx_descNode.textContent = wzx_desc;
        wzx_main.append(wzx_strong, wzx_descNode);
        if (wzx_extra) {
            const wzx_p = document.createElement("p");
            wzx_p.className = "wzx-admin-extra";
            wzx_p.textContent = wzx_extra;
            wzx_main.append(wzx_p);
        }

        const wzx_actionBox = document.createElement("div");
        wzx_actionBox.className = "wzx-admin-actions";
        wzx_actions.forEach((wzx_action) => {
            const wzx_button = document.createElement("button");
            wzx_button.type = "button";
            wzx_button.className = "button small " + (wzx_action.style || "light");
            wzx_button.textContent = wzx_action.label;
            wzx_button.addEventListener("click", wzx_action.onClick);
            wzx_actionBox.append(wzx_button);
        });

        wzx_row.append(wzx_iconNode, wzx_main, wzx_actionBox);
        return wzx_row;
    };

    // 功能：渲染空列表占位文案
    const wzx_renderEmpty = (wzx_box, wzx_text) => {
        const wzx_empty = document.createElement("p");
        wzx_empty.className = "wzx-admin-empty";
        wzx_empty.textContent = wzx_text;
        wzx_box.append(wzx_empty);
    };

    /* ================= 关卡管理 ================= */
    const wzx_levelList = document.getElementById("wzx_levelList");
    const wzx_levelForm = document.getElementById("wzx_levelForm");
    const wzx_levelId = document.getElementById("wzx_levelId");
    const wzx_levelName = document.getElementById("wzx_levelName");
    const wzx_levelIcon = document.getElementById("wzx_levelIcon");
    const wzx_levelTotal = document.getElementById("wzx_levelTotal");
    const wzx_levelStatus = document.getElementById("wzx_levelStatus");

    // 功能：从接口读取关卡列表并渲染
    const wzx_loadLevels = async () => {
        const wzx_payload = await wzx_request("/admin/levels");
        wzx_levels = Array.isArray(wzx_payload.data) ? wzx_payload.data : [];
        wzx_renderLevels();
    };

    // 功能：渲染关卡列表，并在每行绑定编辑与删除
    const wzx_renderLevels = () => {
        wzx_levelList.replaceChildren();
        document.getElementById("wzx_levelCount").textContent = wzx_levels.length + " 个星球";
        if (!wzx_levels.length) {
            wzx_renderEmpty(wzx_levelList, "还没有关卡，用下面的表单新增一个吧");
            return;
        }
        wzx_levels.forEach((wzx_level) => {
            const wzx_statusText = wzx_level.status === "live" ? "开放中" : "准备中";
            wzx_levelList.append(wzx_createRow(
                wzx_level.icon || "🪐",
                wzx_level.name,
                wzx_level.total + " 个关卡 · " + wzx_statusText,
                [
                    { label: "编辑", style: "light", onClick: () => wzx_fillLevelForm(wzx_level) },
                    { label: "删除", style: "orange", onClick: () => wzx_removeLevel(wzx_level.id) }
                ]
            ));
        });
    };

    // 功能：把某一关的信息填进表单，进入编辑状态
    const wzx_fillLevelForm = (wzx_level) => {
        wzx_levelId.value = wzx_level.id;
        wzx_levelName.value = wzx_level.name;
        wzx_levelIcon.value = wzx_level.icon || "🌱";
        wzx_levelTotal.value = String(wzx_level.total);
        wzx_levelStatus.value = wzx_level.status === "live" ? "live" : "draft";
        wzx_levelForm.scrollIntoView({ behavior: "smooth", block: "center" });
        wzx_levelName.focus();
        wzx_toast("已载入“" + wzx_level.name + "”，修改后点保存");
    };

    // 功能：重置关卡表单为新增状态
    const wzx_resetLevelForm = () => {
        wzx_levelForm.reset();
        wzx_levelId.value = "";
        wzx_levelIcon.value = "🌱";
        wzx_levelTotal.value = "10";
        wzx_levelStatus.value = "live";
    };

    // 功能：删除指定关卡（先确认），写入 MySQL 后刷新列表
    const wzx_removeLevel = async (wzx_id) => {
        if (!window.confirm("确定删除这条关卡吗？删除后数据库里也会移除。")) return;
        try {
            const wzx_payload = await wzx_request("/admin/levels/" + encodeURIComponent(wzx_id), "DELETE");
            if (wzx_levelId.value === wzx_id) wzx_resetLevelForm();
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    // 功能：保存关卡，有 id 视为编辑，无 id 视为新增
    const wzx_saveLevel = async (wzx_event) => {
        wzx_event.preventDefault();
        const wzx_name = wzx_levelName.value.trim();
        const wzx_icon = wzx_levelIcon.value.trim() || "🪐";
        const wzx_total = Number.parseInt(wzx_levelTotal.value, 10);
        const wzx_status = wzx_levelStatus.value === "live" ? "live" : "draft";

        if (!wzx_name) return wzx_toast("请填写星球名称");
        if (!Number.isFinite(wzx_total) || wzx_total < 1 || wzx_total > 99) return wzx_toast("关卡数需要是 1—99 的整数");

        const wzx_body = { name: wzx_name, icon: wzx_icon, total: wzx_total, status: wzx_status };
        const wzx_editingId = wzx_levelId.value;
        try {
            const wzx_payload = wzx_editingId
                ? await wzx_request("/admin/levels/" + encodeURIComponent(wzx_editingId), "PUT", wzx_body)
                : await wzx_request("/admin/levels", "POST", wzx_body);
            wzx_resetLevelForm();
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    /* ================= 公告管理 ================= */
    const wzx_noticeList = document.getElementById("wzx_noticeList");
    const wzx_noticeForm = document.getElementById("wzx_noticeForm");
    const wzx_noticeId = document.getElementById("wzx_noticeId");
    const wzx_noticeTitle = document.getElementById("wzx_noticeTitle");
    const wzx_noticeContent = document.getElementById("wzx_noticeContent");
    const wzx_noticeTop = document.getElementById("wzx_noticeTop");

    // 功能：从接口读取公告列表并渲染
    const wzx_loadNotices = async () => {
        const wzx_payload = await wzx_request("/admin/notices");
        wzx_notices = Array.isArray(wzx_payload.data) ? wzx_payload.data : [];
        wzx_renderNotices();
    };

    // 功能：渲染公告列表，支持编辑、置顶切换与删除
    const wzx_renderNotices = () => {
        wzx_noticeList.replaceChildren();
        document.getElementById("wzx_noticeCount").textContent = wzx_notices.length + " 条公告";
        if (!wzx_notices.length) {
            wzx_renderEmpty(wzx_noticeList, "还没有公告，发布一条试试");
            return;
        }
        wzx_notices.forEach((wzx_notice) => {
            const wzx_time = new Date(Number(wzx_notice.createdAt) || Date.now())
                .toLocaleString("zh-CN", { hour12: false });
            wzx_noticeList.append(wzx_createRow(
                wzx_notice.top ? "📌" : "📣",
                wzx_notice.title,
                wzx_notice.content,
                [
                    { label: "编辑", style: "light", onClick: () => wzx_fillNoticeForm(wzx_notice) },
                    {
                        label: wzx_notice.top ? "取消置顶" : "置顶",
                        style: "light",
                        onClick: () => wzx_toggleNoticeTop(wzx_notice.id)
                    },
                    { label: "删除", style: "orange", onClick: () => wzx_removeNotice(wzx_notice.id) }
                ],
                wzx_time
            ));
        });
    };

    // 功能：把公告内容填进表单，进入编辑状态
    const wzx_fillNoticeForm = (wzx_notice) => {
        wzx_noticeId.value = wzx_notice.id;
        wzx_noticeTitle.value = wzx_notice.title;
        wzx_noticeContent.value = wzx_notice.content;
        wzx_noticeTop.checked = Boolean(wzx_notice.top);
        wzx_noticeForm.scrollIntoView({ behavior: "smooth", block: "center" });
        wzx_noticeTitle.focus();
        wzx_toast("已载入公告，修改后点保存");
    };

    // 功能：重置公告表单
    const wzx_resetNoticeForm = () => {
        wzx_noticeForm.reset();
        wzx_noticeId.value = "";
        wzx_noticeTop.checked = false;
    };

    // 功能：切换公告置顶状态
    const wzx_toggleNoticeTop = async (wzx_id) => {
        try {
            const wzx_payload = await wzx_request("/admin/notices/" + encodeURIComponent(wzx_id) + "/top", "PATCH");
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    // 功能：删除公告并刷新列表
    const wzx_removeNotice = async (wzx_id) => {
        if (!window.confirm("确定删除这条公告吗？删除后数据库里也会移除。")) return;
        try {
            const wzx_payload = await wzx_request("/admin/notices/" + encodeURIComponent(wzx_id), "DELETE");
            if (wzx_noticeId.value === wzx_id) wzx_resetNoticeForm();
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    // 功能：保存公告，有 id 视为编辑，无 id 视为发布
    const wzx_saveNotice = async (wzx_event) => {
        wzx_event.preventDefault();
        const wzx_title = wzx_noticeTitle.value.trim();
        const wzx_content = wzx_noticeContent.value.trim();
        if (!wzx_title) return wzx_toast("请填写公告标题");
        if (!wzx_content) return wzx_toast("请填写公告内容");

        const wzx_body = { title: wzx_title, content: wzx_content, top: wzx_noticeTop.checked };
        const wzx_editingId = wzx_noticeId.value;
        try {
            const wzx_payload = wzx_editingId
                ? await wzx_request("/admin/notices/" + encodeURIComponent(wzx_editingId), "PUT", wzx_body)
                : await wzx_request("/admin/notices", "POST", wzx_body);
            wzx_resetNoticeForm();
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    /* ================= 奖励配置 ================= */
    const wzx_rewardForm = document.getElementById("wzx_rewardForm");

    // 功能：读取奖励配置并回填表单
    const wzx_loadRewards = async () => {
        const wzx_payload = await wzx_request("/admin/rewards");
        wzx_rewards = wzx_payload.data || wzx_rewards;
        wzx_renderRewards();
    };

    // 功能：把奖励配置显示到表单
    const wzx_renderRewards = () => {
        document.getElementById("wzx_passCoin").value = String(wzx_rewards.passCoin);
        document.getElementById("wzx_passStar").value = String(wzx_rewards.passStar);
        document.getElementById("wzx_signCoin").value = String(wzx_rewards.signCoin);
    };

    // 功能：校验并保存奖励配置，保存后结算页立即生效
    const wzx_saveRewards = async (wzx_event) => {
        wzx_event.preventDefault();
        const wzx_passCoin = Number.parseInt(document.getElementById("wzx_passCoin").value, 10);
        const wzx_passStar = Number.parseInt(document.getElementById("wzx_passStar").value, 10);
        const wzx_signCoin = Number.parseInt(document.getElementById("wzx_signCoin").value, 10);
        if (![wzx_passCoin, wzx_passStar, wzx_signCoin].every((wzx_value) => Number.isFinite(wzx_value) && wzx_value >= 0 && wzx_value <= 999)) {
            return wzx_toast("奖励需要是 0—999 的整数");
        }
        try {
            const wzx_payload = await wzx_request("/admin/rewards", "PUT", {
                passCoin: wzx_passCoin,
                passStar: wzx_passStar,
                signCoin: wzx_signCoin
            });
            wzx_rewards = wzx_payload.data || wzx_rewards;
            wzx_renderRewards();
            await wzx_loadLogs();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    /* ================= 操作记录 ================= */
    const wzx_logList = document.getElementById("wzx_logList");

    // 功能：读取最近的增删改记录并渲染，证明改动已写入 MySQL
    const wzx_loadLogs = async () => {
        if (!wzx_logList) return;
        const wzx_payload = await wzx_request("/admin/logs?limit=12");
        const wzx_logs = Array.isArray(wzx_payload.data) ? wzx_payload.data : [];
        const wzx_labels = { create: "新增", update: "修改", delete: "删除", top: "置顶", untop: "取消置顶", reset: "重置" };
        wzx_logList.replaceChildren();
        document.getElementById("wzx_logCount").textContent = wzx_logs.length + " 条记录";
        if (!wzx_logs.length) {
            wzx_renderEmpty(wzx_logList, "还没有操作记录，新增或修改一条数据试试");
            return;
        }
        wzx_logs.forEach((wzx_log) => {
            const wzx_row = document.createElement("div");
            wzx_row.className = "wzx-admin-item";
            const wzx_badge = document.createElement("span");
            wzx_badge.className = "pill";
            wzx_badge.textContent = wzx_labels[wzx_log.action] || wzx_log.action;

            const wzx_main = document.createElement("div");
            wzx_main.className = "wzx-admin-main";
            const wzx_strong = document.createElement("strong");
            wzx_strong.textContent = wzx_log.summary;
            const wzx_time = document.createElement("p");
            wzx_time.className = "wzx-admin-extra";
            wzx_time.textContent = wzx_log.createdAt + " · " + wzx_log.entity + " · " + wzx_log.targetId;
            wzx_main.append(wzx_strong, wzx_time);

            wzx_row.append(wzx_badge, wzx_main);
            wzx_logList.append(wzx_row);
        });
    };

    /* ================= 玩家数据 ================= */
    const wzx_playerList = document.getElementById("wzx_playerList");

    // 功能：读取本地注册玩家（没有注册数据时展示提示）
    const wzx_readPlayers = () => {
        const wzx_users = wzx_readJson(WZX_USER_KEY, []);
        return Array.isArray(wzx_users) ? wzx_users : [];
    };

    // 功能：给当前本机金币加 50 并刷新显示
    const wzx_grantCoins = () => {
        const wzx_current = Math.max(0, Number.parseInt(localStorage.getItem("planetCoins") || "286", 10) || 0);
        const wzx_next = wzx_current + 50;
        localStorage.setItem("planetCoins", String(wzx_next));
        wzx_renderPlayers();
        wzx_toast("已发放 50 星球能量，当前 " + wzx_next);
    };

    // 功能：把本机闯关进度重置到第 1 关
    const wzx_resetProgress = () => {
        localStorage.setItem("planetProgress", "1");
        localStorage.removeItem("planetLastResult");
        localStorage.removeItem("planetLastLevel");
        wzx_renderPlayers();
        wzx_toast("闯关进度已重置到第 1 关");
    };

    // 功能：渲染玩家列表（本机注册账号，未注册时也展示当前本机玩家）
    const wzx_renderPlayers = () => {
        const wzx_players = wzx_readPlayers();
        const wzx_coins = Math.max(0, Number.parseInt(localStorage.getItem("planetCoins") || "286", 10) || 0);
        const wzx_progress = Math.max(1, Number.parseInt(localStorage.getItem("planetProgress") || "1", 10) || 1);
        const wzx_display = wzx_players.length ? wzx_players : [{
            nickname: localStorage.getItem("planetProfile-name") || "本机牧羊人",
            phone: "未登录账号"
        }];
        wzx_playerList.replaceChildren();

        wzx_display.forEach((wzx_player) => {
            wzx_playerList.append(wzx_createRow(
                "🐑",
                wzx_player.nickname || "未命名牧羊人",
                (wzx_player.phone || "未填写手机号") + " · 本机金币 " + wzx_coins + " · 在第 " + wzx_progress + " 关",
                [
                    { label: "发 50 金币", style: "light", onClick: wzx_grantCoins },
                    { label: "重置进度", style: "orange", onClick: wzx_resetProgress }
                ]
            ));
        });
    };

    /* ================= 统计、导出与清空 ================= */
    // 功能：统计卡片按接口数据计算，玩家数仍取本机
    const wzx_renderStats = () => {
        const wzx_totals = wzx_levels.reduce((wzx_sum, wzx_level) => wzx_sum + (Number(wzx_level.total) || 0), 0);
        document.getElementById("wzx_statPlanets").textContent = String(wzx_levels.filter((wzx_level) => wzx_level.status === "live").length);
        document.getElementById("wzx_statLevels").textContent = String(wzx_totals);
        document.getElementById("wzx_statNotices").textContent = String(wzx_notices.length);
        document.getElementById("wzx_statPlayers").textContent = String(wzx_readPlayers().length);
    };

    // 功能：导出后台三份数据为 JSON 文件
    const wzx_exportData = () => {
        const wzx_payload = {
            levels: wzx_levels,
            notices: wzx_notices,
            rewards: wzx_rewards,
            exportedAt: new Date().toISOString()
        };
        const wzx_blob = new Blob([JSON.stringify(wzx_payload, null, 2)], { type: "application/json" });
        const wzx_url = URL.createObjectURL(wzx_blob);
        const wzx_link = document.createElement("a");
        wzx_link.href = wzx_url;
        wzx_link.download = "wzx-admin-data.json";
        document.body.append(wzx_link);
        wzx_link.click();
        wzx_link.remove();
        URL.revokeObjectURL(wzx_url);
        wzx_toast("已导出 wzx-admin-data.json");
    };

    // 功能：清空数据库并恢复示例内容（二次确认）
    const wzx_clearData = async () => {
        if (!window.confirm("确定清空关卡、公告与奖励配置吗？数据库会删除现有数据并写回默认示例。")) return;
        try {
            const wzx_payload = await wzx_request("/admin/reset", "POST");
            wzx_resetLevelForm();
            wzx_resetNoticeForm();
            await wzx_refreshAll();
            wzx_toast(wzx_payload.msg);
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    // 功能：三类数据全部重新拉取，保证列表、统计与操作记录一致
    const wzx_refreshAll = async () => {
        try {
            await Promise.all([wzx_loadLevels(), wzx_loadNotices(), wzx_loadRewards(), wzx_loadLogs()]);
            wzx_renderStats();
        } catch (wzx_error) {
            wzx_handleError(wzx_error);
        }
    };

    // 功能：绑定全部表单与按钮，并完成首屏渲染
    const wzx_init = () => {
        if (!wzx_levelForm) return;
        wzx_levelForm.addEventListener("submit", wzx_saveLevel);
        document.getElementById("wzx_levelReset").addEventListener("click", () => {
            wzx_resetLevelForm();
            wzx_toast("已切换到新增模式");
        });
        wzx_noticeForm.addEventListener("submit", wzx_saveNotice);
        document.getElementById("wzx_noticeReset").addEventListener("click", () => {
            wzx_resetNoticeForm();
            wzx_toast("已切换到发布模式");
        });
        wzx_rewardForm.addEventListener("submit", wzx_saveRewards);
        document.getElementById("wzx_export").addEventListener("click", wzx_exportData);
        document.getElementById("wzx_clear").addEventListener("click", wzx_clearData);

        wzx_renderLevels();
        wzx_renderNotices();
        wzx_renderRewards();
        wzx_renderPlayers();
        wzx_resetLevelForm();
        wzx_resetNoticeForm();
        wzx_renderStats();
        wzx_refreshAll();
    };

    wzx_init();
})();
