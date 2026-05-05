-- Gameboxd – Esquema de base de datos
-- Importar en phpMyAdmin o ejecutar: mysql -u root -p < sql.sql

CREATE DATABASE IF NOT EXISTS gameboxd;
USE gameboxd;

-- ── Usuarios ─────────────────────────────────────────────────────────────────
CREATE TABLE `usuarios` (
  `id`             int(11)      NOT NULL AUTO_INCREMENT,
  `nombre_usuario` varchar(50)  NOT NULL,
  `email`          varchar(100) NOT NULL,
  `password`       varchar(255) NOT NULL,
  `avatar`         mediumtext   DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_nombre_usuario` (`nombre_usuario`),
  UNIQUE KEY `uq_email`          (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Biblioteca (juegos guardados por usuario) ─────────────────────────────────
CREATE TABLE `juegos` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `igdb_id`    bigint(20)   NOT NULL,
  `titulo`     varchar(150) NOT NULL,
  `cover_url`  varchar(255) DEFAULT NULL,
  `puntuacion` int(11)      DEFAULT NULL,
  `usuario_id` int(11)      DEFAULT NULL,
  `fecha`      timestamp    NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_game_per_user` (`usuario_id`, `igdb_id`),
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Favoritos destacados del perfil ───────────────────────────────────────────
CREATE TABLE `favoritos_destacados` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)      NOT NULL,
  `igdb_id`    varchar(100) NOT NULL,
  `titulo`     varchar(255) NOT NULL,
  `cover_url`  text         DEFAULT NULL,
  `orden`      int(11)      DEFAULT 0,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Listas personalizadas ─────────────────────────────────────────────────────
CREATE TABLE `listas` (
  `id`          int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id`  int(11)      NOT NULL,
  `nombre`      varchar(255) NOT NULL,
  `descripcion` text         DEFAULT NULL,
  `fecha`       datetime     DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `lista_juegos` (
  `id`        int(11)      NOT NULL AUTO_INCREMENT,
  `lista_id`  int(11)      NOT NULL,
  `igdb_id`   varchar(100) NOT NULL,
  `titulo`    varchar(255) NOT NULL,
  `cover_url` text         DEFAULT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`lista_id`) REFERENCES `listas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Pendientes ────────────────────────────────────────────────────────────────
CREATE TABLE `pendientes` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)      NOT NULL,
  `igdb_id`    varchar(100) NOT NULL,
  `titulo`     varchar(255) NOT NULL,
  `cover_url`  text         DEFAULT NULL,
  `fecha`      datetime     DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Reseñas ───────────────────────────────────────────────────────────────────
CREATE TABLE `resenas` (
  `id`                int(11)       NOT NULL AUTO_INCREMENT,
  `usuario_id`        int(11)       NOT NULL,
  `juego_id`          int(11)       NOT NULL,
  `puntuacion`        decimal(3,1)  NOT NULL,
  `resena`            text          NOT NULL,
  `fecha_creada`      timestamp     NOT NULL DEFAULT current_timestamp(),
  `fecha_actualizada` timestamp     NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_resena_per_user_game` (`usuario_id`, `juego_id`),
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`juego_id`)   REFERENCES `juegos`   (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Social: seguidores ────────────────────────────────────────────────────────
CREATE TABLE `seguidores` (
  `id`          int(11)  NOT NULL AUTO_INCREMENT,
  `seguidor_id` int(11)  NOT NULL,
  `seguido_id`  int(11)  NOT NULL,
  `fecha`       datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_follow` (`seguidor_id`, `seguido_id`),
  FOREIGN KEY (`seguidor_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`seguido_id`)  REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Social: bloqueados ────────────────────────────────────────────────────────
CREATE TABLE `bloqueados` (
  `id`            int(11)  NOT NULL AUTO_INCREMENT,
  `bloqueador_id` int(11)  NOT NULL,
  `bloqueado_id`  int(11)  NOT NULL,
  `fecha`         datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bloqueo` (`bloqueador_id`, `bloqueado_id`),
  FOREIGN KEY (`bloqueador_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`bloqueado_id`)  REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Notificaciones ────────────────────────────────────────────────────────────
CREATE TABLE `notificaciones` (
  `id`         int(11)                              NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)                              NOT NULL,
  `tipo`       enum('nuevo_seguidor','nueva_resena') NOT NULL,
  `datos`      json                                 NOT NULL,
  `leida`      tinyint(1)                           DEFAULT 0,
  `fecha`      datetime                             DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_notif_usuario` (`usuario_id`, `leida`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
