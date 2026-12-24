CREATE DATABASE IF NOT EXISTS aim_computers_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE aim_computers_db;

CREATE TABLE IF NOT EXISTS student_crud_records (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  gmail VARCHAR(150) NOT NULL DEFAULT '',
  date_of_birth DATE NOT NULL,
  course VARCHAR(100) NOT NULL,
  fees DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  paid DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  due DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL DEFAULT '',
  phone_number VARCHAR(30) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'email',
  attempts INT NOT NULL DEFAULT 0,
  used TINYINT(1) NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_password_reset_expires (expires_at),
  CONSTRAINT fk_password_reset_user
    FOREIGN KEY (user_id) REFERENCES admin_users(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id INT NOT NULL,
  username VARCHAR(80) NOT NULL,
  email VARCHAR(150) NOT NULL DEFAULT '',
  role VARCHAR(40) NOT NULL DEFAULT 'admin',
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_sessions_expires (expires_at),
  CONSTRAINT fk_auth_sessions_user
    FOREIGN KEY (user_id) REFERENCES admin_users(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_handoffs (
  code_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id INT NOT NULL,
  used TINYINT(1) NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_handoffs_expires (expires_at),
  CONSTRAINT fk_auth_handoffs_user
    FOREIGN KEY (user_id) REFERENCES admin_users(id)
    ON DELETE CASCADE
);
