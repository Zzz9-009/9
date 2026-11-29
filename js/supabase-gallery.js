// 功能：拼接某张表的 REST 接口地址，查询参数可省略
function wzx_apiUrl(wzx_table, wzx_query) {
  const wzx_base = wzx_supabase.url + "/rest/v1/" + wzx_table;
  return wzx_query ? wzx_base + "?" + wzx_query : wzx_base;
}

// 功能：带 apikey 请求一张表的数据，返回 JSON 数组；非 2xx 时抛出可读错误
async function wzx_fetchTable(wzx_table, wzx_query) {
  const wzx_res = await fetch(wzx_apiUrl(wzx_table, wzx_query), {
    headers: {
      apikey: wzx_supabase.key,
      Accept: "application/json"
    }
  });

  if (!wzx_res.ok) {
    // 404 通常代表项目被暂停，或表名写错；把状态码和返回正文一起抛给界面
    const wzx_text = await wzx_res.text();
    throw new Error(wzx_table + " 请求失败：HTTP " + wzx_res.status + " " + wzx_text.slice(0, 160));
  }

  return wzx_res.json();
}

// 功能：把数据库里的图片路径转换为本目录可访问的相对路径
function wzx_toLocalPath(wzx_path) {
  if (!wzx_path) return "";
  return wzx_path.charAt(0) === "/" ? "." + wzx_path : wzx_path;
}

// 功能：按展览 id 分组，统计每场展览的展品数量与参观平均分
function wzx_groupByExhibition(wzx_artworks, wzx_visits) {
  const wzx_map = {};

  wzx_artworks.forEach(function (wzx_item) {
    const wzx_id = wzx_item.exhibition_id;
    if (!wzx_map[wzx_id]) wzx_map[wzx_id] = { artworks: [], visits: [] };
    wzx_map[wzx_id].artworks.push(wzx_item);
  });

  wzx_visits.forEach(function (wzx_item) {
    const wzx_id = wzx_item.exhibition_id;
    if (!wzx_map[wzx_id]) wzx_map[wzx_id] = { artworks: [], visits: [] };
    wzx_map[wzx_id].visits.push(wzx_item);
  });

  return wzx_map;
}

// 功能：把一位观众的评分汇总成一场展览的平均分，保留一位小数
function wzx_avgRating(wzx_visits) {
  if (!wzx_visits.length) return "暂无评分";
  const wzx_sum = wzx_visits.reduce(function (wzx_all, wzx_item) {
    return wzx_all + Number(wzx_item.rating);
  }, 0);
  return (wzx_sum / wzx_visits.length).toFixed(1) + " 分";
}

// 功能：生成一张展览卡片，包含封面、主题、关联展品与参观评分
function wzx_renderCard(wzx_exhibition, wzx_group) {
  const wzx_card = document.createElement("article");
  wzx_card.className = "wzx_card";

  const wzx_artworkNames = wzx_group.artworks
    .map(function (wzx_item) { return wzx_item.title; })
    .join(" · ");

  wzx_card.innerHTML =
    '<div class="wzx_card-cover">' +
      '<img src="' + wzx_toLocalPath(wzx_exhibition.cover_image) + '" alt="' + wzx_exhibition.title + '展览封面">' +
      '<span class="wzx_card-theme">' + wzx_exhibition.theme + "</span>" +
    "</div>" +
    '<div class="wzx_card-body">' +
      "<h3>" + wzx_exhibition.title + "</h3>" +
      '<p class="wzx_card-sub">' + wzx_exhibition.subtitle + "</p>" +
      '<p class="wzx_card-meta">' + wzx_exhibition.venue + " · " +
        wzx_exhibition.start_date + " 至 " + wzx_exhibition.end_date + "</p>" +
      '<p class="wzx_card-desc">' + wzx_exhibition.description + "</p>" +
      '<dl class="wzx_card-stats">' +
        "<div><dt>关联展品</dt><dd>" + wzx_group.artworks.length + " 件</dd></div>" +
        "<div><dt>参观记录</dt><dd>" + wzx_group.visits.length + " 条</dd></div>" +
        "<div><dt>平均评分</dt><dd>" + wzx_avgRating(wzx_group.visits) + "</dd></div>" +
      "</dl>" +
      (wzx_artworkNames ? '<p class="wzx_card-works">展品：' + wzx_artworkNames + "</p>" : "") +
    "</div>";

  return wzx_card;
}

// 功能：切换页面状态提示，成功时显示条数，失败时显示接口返回的原始错误
function wzx_showStatus(wzx_text, wzx_isError) {
  const wzx_status = document.getElementById("wzx_status");
  wzx_status.textContent = wzx_text;
  wzx_status.classList.toggle("wzx_status--error", Boolean(wzx_isError));
}

// 功能：并发请求三张表，合并关联数据后渲染卡片列表
async function wzx_loadGallery() {
  const wzx_grid = document.getElementById("wzx_grid");
  wzx_grid.innerHTML = "";
  wzx_showStatus("正在请求 Supabase …", false);

  try {
    const wzx_result = await Promise.all([
      wzx_fetchTable("wzx_exhibitions", "select=*&order=id"),
      wzx_fetchTable("wzx_artworks", "select=*&order=id"),
      wzx_fetchTable("wzx_visits", "select=*&order=id")
    ]);

    const wzx_exhibitions = wzx_result[0];
    const wzx_artworks = wzx_result[1];
    const wzx_visits = wzx_result[2];
    const wzx_groupMap = wzx_groupByExhibition(wzx_artworks, wzx_visits);

    wzx_exhibitions.forEach(function (wzx_exhibition) {
      const wzx_group = wzx_groupMap[wzx_exhibition.id] || { artworks: [], visits: [] };
      wzx_grid.appendChild(wzx_renderCard(wzx_exhibition, wzx_group));
    });

    wzx_showStatus(
      "云端返回：" + wzx_exhibitions.length + " 场展览 / " +
      wzx_artworks.length + " 件展品 / " + wzx_visits.length + " 条参观记录",
      false
    );

    console.log("Supabase 三表返回：", {
      exhibitions: wzx_exhibitions,
      artworks: wzx_artworks,
      visits: wzx_visits
    });
  } catch (wzx_error) {
    wzx_showStatus(wzx_error.message, true);
    console.error("Supabase 请求失败：", wzx_error);
  }
}

// 功能：绑定重新加载按钮并执行首次加载
function wzx_init() {
  document.getElementById("wzx_reload").addEventListener("click", wzx_loadGallery);
  wzx_loadGallery();
}

wzx_init();
