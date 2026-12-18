-- 羊了个羊：星球运营后台数据库
-- 姓名：王振旭 | 学号：24002120207 | 时间：2026-12-18 | 大模型：DeepSeek-V4.1-Flash
-- 用法：mysql -u root -p < setup.sql

CREATE DATABASE IF NOT EXISTS wzx_planet DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE wzx_planet;

DROP TABLE IF EXISTS wzx_admin_levels;
CREATE TABLE wzx_admin_levels (
  id VARCHAR(32) NOT NULL COMMENT '关卡业务 id',
  icon VARCHAR(8) NOT NULL DEFAULT '🪐' COMMENT '星球图标',
  name VARCHAR(50) NOT NULL COMMENT '星球名称',
  total INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '关卡数量',
  status VARCHAR(10) NOT NULL DEFAULT 'draft' COMMENT 'live 开放中 / draft 准备中',
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间，精确到毫秒便于新增排前',
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间',
  PRIMARY KEY (id),
  KEY idx_create_time (create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营后台关卡表';

-- 列表按创建时间倒序，显式给出递增时间，让青草星球排第一
INSERT INTO wzx_admin_levels (id, icon, name, total, status, create_time) VALUES
('lv-caihong', '🌈', '彩虹山丘', 18, 'live', '2026-12-18 08:00:00'),
('lv-moli', '🍄', '蘑菇小林', 9, 'draft', '2026-12-18 08:00:01'),
('lv-xingguang', '✨', '星光牧场', 15, 'live', '2026-12-18 08:00:02'),
('lv-yunduo', '☁️', '云朵牧场', 10, 'draft', '2026-12-18 08:00:03'),
('lv-paopao', '🌊', '泡泡海星', 12, 'draft', '2026-12-18 08:00:04'),
('lv-qingcao', '🌱', '青草星球', 20, 'live', '2026-12-18 08:00:05');

DROP TABLE IF EXISTS wzx_admin_notices;
CREATE TABLE wzx_admin_notices (
  id VARCHAR(32) NOT NULL COMMENT '公告业务 id',
  title VARCHAR(100) NOT NULL COMMENT '公告标题',
  content VARCHAR(500) NOT NULL DEFAULT '' COMMENT '公告内容',
  top TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否置顶 1 是 0 否',
  created_at BIGINT NOT NULL DEFAULT 0 COMMENT '发布时间（毫秒时间戳）',
  update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后修改时间',
  PRIMARY KEY (id),
  KEY idx_top_time (top, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营后台公告表';

INSERT INTO wzx_admin_notices (id, title, content, top, created_at) VALUES
('nt-welcome', '星球试运营开始啦', '青草星球已开放 20 个关卡，通关可获得星球能量。', 1, 1766000000000),
('nt-shop', '羊羊商店上新', '新装扮已上架，用星球能量即可兑换。', 0, 1766000001000),
('nt-daily', '每日签到领能量', '打开任务页签到即可领取签到金币，连续签到奖励更多。', 0, 1766000002000);

DROP TABLE IF EXISTS wzx_admin_rewards;
CREATE TABLE wzx_admin_rewards (
  id TINYINT UNSIGNED NOT NULL COMMENT '固定为 1，只保留一份配置',
  pass_coin INT NOT NULL DEFAULT 20 COMMENT '通关金币',
  pass_star INT NOT NULL DEFAULT 3 COMMENT '通关星星',
  sign_coin INT NOT NULL DEFAULT 10 COMMENT '签到金币',
  update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后修改时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营后台奖励配置表';

INSERT INTO wzx_admin_rewards (id, pass_coin, pass_star, sign_coin) VALUES (1, 20, 3, 10);

DROP TABLE IF EXISTS wzx_admin_logs;
CREATE TABLE wzx_admin_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  entity VARCHAR(16) NOT NULL DEFAULT '' COMMENT 'level / notice / reward / system',
  action VARCHAR(16) NOT NULL DEFAULT '' COMMENT 'create / update / delete / top / untop / reset',
  target_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT '被操作记录的业务 id',
  summary VARCHAR(500) NOT NULL DEFAULT '' COMMENT '操作内容摘要',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (id),
  KEY idx_entity_time (entity, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营后台增删改操作记录表';

SELECT COUNT(*) AS level_total FROM wzx_admin_levels;
SELECT COUNT(*) AS notice_total FROM wzx_admin_notices;
SELECT COUNT(*) AS reward_total FROM wzx_admin_rewards;
SELECT COUNT(*) AS log_total FROM wzx_admin_logs;
