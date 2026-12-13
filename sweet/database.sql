-- База данных кондитерской «Sweet dreams»
-- Импорт: phpMyAdmin → Импорт → выбрать этот файл
-- или в консоли: mysql -u root < database.sql

CREATE DATABASE IF NOT EXISTS `sweet_dreams`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `sweet_dreams`;

-- Заявки на обратный звонок
CREATE TABLE IF NOT EXISTS `callbacks` (
    `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name`       VARCHAR(100) NOT NULL,
    `phone`      VARCHAR(11)  NOT NULL COMMENT 'только цифры, например 79388654665',
    `status`     ENUM('new','done') NOT NULL DEFAULT 'new',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_callbacks_status` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Отзывы (на сайте показывать только is_approved = 1)
CREATE TABLE IF NOT EXISTS `reviews` (
    `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name`        VARCHAR(100) NOT NULL,
    `rating`      TINYINT UNSIGNED NOT NULL COMMENT 'от 1 до 5',
    `text`        TEXT NOT NULL,
    `is_approved` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0 — на модерации, 1 — опубликован',
    `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_reviews_approved` (`is_approved`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Заказы: доставка или самовывоз
CREATE TABLE IF NOT EXISTS `orders` (
    `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name`         VARCHAR(100) NOT NULL,
    `phone`        VARCHAR(11)  NOT NULL,
    `email`        VARCHAR(150) NULL,
    `item`         VARCHAR(100) NOT NULL COMMENT 'выбранный десерт',
    `quantity`     SMALLINT UNSIGNED NOT NULL,
    `receive_type` ENUM('delivery','pickup') NOT NULL COMMENT 'delivery — доставка, pickup — самовывоз',
    `receive_date` DATE NOT NULL,
    `address`      VARCHAR(255) NULL COMMENT 'заполняется только для доставки',
    `comment`      VARCHAR(1000) NULL,
    `status`       ENUM('new','confirmed','done','cancelled') NOT NULL DEFAULT 'new',
    `created_at`   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_orders_status` (`status`, `created_at`),
    KEY `idx_orders_date` (`receive_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
