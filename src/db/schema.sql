DROP DATABASE IF EXISTS steady_sidejob;
CREATE DATABASE steady_sidejob CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE steady_sidejob;

CREATE TABLE users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  open_id VARCHAR(64) NOT NULL UNIQUE,
  user_type VARCHAR(20) NOT NULL DEFAULT 'worker',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE assessments (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  daily_time INT NOT NULL,
  skill_level VARCHAR(20) NOT NULL,
  specific_skill VARCHAR(30) DEFAULT '',
  accept_camera TINYINT(1) NOT NULL,
  accept_sales TINYINT(1) NOT NULL,
  income_goal INT NOT NULL,
  risk_level VARCHAR(20) NOT NULL,
  result_code VARCHAR(50) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_assessment_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE sidejob_templates (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  track VARCHAR(50) NOT NULL,
  description TEXT NOT NULL,
  suitable_for TEXT NOT NULL,
  risk_notice TEXT NOT NULL,
  income_expectation VARCHAR(120) NOT NULL,
  difficulty TINYINT NOT NULL,
  time_level VARCHAR(20) NOT NULL,
  start_cost VARCHAR(20) NOT NULL,
  publish_status VARCHAR(20) NOT NULL DEFAULT 'published',
  icon VARCHAR(30) DEFAULT NULL,
  status TINYINT NOT NULL DEFAULT 1
);

CREATE TABLE plans (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  assessment_id BIGINT NOT NULL,
  sidejob_code VARCHAR(50) NOT NULL,
  title VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  current_day INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_plan_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_plan_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id)
);

CREATE TABLE plan_tasks (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  plan_id BIGINT NOT NULL,
  day_no INT NOT NULL,
  task_title VARCHAR(200) NOT NULL,
  task_desc TEXT NOT NULL,
  task_steps TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_task_plan FOREIGN KEY (plan_id) REFERENCES plans(id)
);

CREATE TABLE checkins (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  plan_id BIGINT NOT NULL,
  task_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL,
  note VARCHAR(500) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkin_plan FOREIGN KEY (plan_id) REFERENCES plans(id),
  CONSTRAINT fk_checkin_task FOREIGN KEY (task_id) REFERENCES plan_tasks(id),
  CONSTRAINT fk_checkin_user FOREIGN KEY (user_id) REFERENCES users(id)
);
