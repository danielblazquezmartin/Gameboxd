-- Gameboxd – Esquema completo + datos de demo
-- Ejecutar: mysql -u root < sql.sql
-- O importar directamente desde phpMyAdmin

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS gameboxd
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE gameboxd;

-- ── Usuarios ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id`             int(11)      NOT NULL AUTO_INCREMENT,
  `nombre_usuario` varchar(50)  NOT NULL,
  `email`          varchar(100) NOT NULL,
  `password`       varchar(255) NOT NULL,
  `avatar`         text         NOT NULL DEFAULT '',
  `creado_en`      timestamp    NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre_usuario` (`nombre_usuario`),
  UNIQUE KEY `email`          (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Biblioteca (juegos guardados por usuario) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS `juegos` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `igdb_id`    int(11)      NOT NULL,
  `titulo`     varchar(150) NOT NULL,
  `cover_url`  text         DEFAULT NULL,
  `usuario_id` int(11)      NOT NULL,
  `fecha`      datetime     DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_juego_usuario` (`igdb_id`, `usuario_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `juegos_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Favoritos destacados del perfil ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `favoritos_destacados` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)      NOT NULL,
  `igdb_id`    varchar(100) NOT NULL,
  `titulo`     varchar(255) NOT NULL,
  `cover_url`  text         DEFAULT NULL,
  `orden`      int(11)      DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_fav_destacado` (`usuario_id`, `igdb_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Listas personalizadas ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `listas` (
  `id`          int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id`  int(11)      NOT NULL,
  `nombre`      varchar(255) NOT NULL,
  `descripcion` text         DEFAULT NULL,
  `fecha`       datetime     DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `lista_juegos` (
  `id`        int(11)      NOT NULL AUTO_INCREMENT,
  `lista_id`  int(11)      NOT NULL,
  `igdb_id`   varchar(100) NOT NULL,
  `titulo`    varchar(255) NOT NULL,
  `cover_url` text         DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_lista_juego` (`lista_id`, `igdb_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Pendientes ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `pendientes` (
  `id`         int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)      NOT NULL,
  `igdb_id`    varchar(100) NOT NULL,
  `titulo`     varchar(255) NOT NULL,
  `cover_url`  text         DEFAULT NULL,
  `fecha`      datetime     DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_pendiente` (`usuario_id`, `igdb_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Reseñas ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `resenas` (
  `id`                int(11)      NOT NULL AUTO_INCREMENT,
  `usuario_id`        int(11)      NOT NULL,
  `juego_id`          int(11)      NOT NULL,
  `puntuacion`        decimal(3,1) NOT NULL,
  `resena`            text         DEFAULT NULL,
  `fecha_creada`      datetime     DEFAULT current_timestamp(),
  `fecha_actualizada` datetime     DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_resena` (`usuario_id`, `juego_id`),
  KEY `juego_id` (`juego_id`),
  CONSTRAINT `resenas_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `resenas_ibfk_2` FOREIGN KEY (`juego_id`)   REFERENCES `juegos`   (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Social: seguidores ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `seguidores` (
  `id`          int(11)  NOT NULL AUTO_INCREMENT,
  `seguidor_id` int(11)  NOT NULL,
  `seguido_id`  int(11)  NOT NULL,
  `fecha`       datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_follow` (`seguidor_id`, `seguido_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Social: bloqueados ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `bloqueados` (
  `id`            int(11)  NOT NULL AUTO_INCREMENT,
  `bloqueador_id` int(11)  NOT NULL,
  `bloqueado_id`  int(11)  NOT NULL,
  `fecha`         datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_bloqueo` (`bloqueador_id`, `bloqueado_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Notificaciones ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `notificaciones` (
  `id`         int(11)                               NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11)                               NOT NULL,
  `tipo`       enum('nuevo_seguidor','nueva_resena')  NOT NULL,
  `datos`      longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL
               CHECK (json_valid(`datos`)),
  `leida`      tinyint(1)  DEFAULT 0,
  `fecha`      datetime    DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_notifu` (`usuario_id`, `leida`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── Caché top Twitch ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `top_twitch_cache` (
  `posicion`    int(11)      NOT NULL,
  `twitch_id`   varchar(50)  DEFAULT NULL,
  `name`        varchar(255) DEFAULT NULL,
  `box_art_url` text         DEFAULT NULL,
  `igdb_id`     varchar(50)  DEFAULT NULL,
  `updated_at`  timestamp    NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`posicion`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ════════════════════════════════════════════════════════════════════════════════
-- DATOS DE DEMO  (prueba1 – prueba10 + Prueba11 · contraseña: Prueba1@)
-- ════════════════════════════════════════════════════════════════════════════════

-- ── Usuarios demo ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO `usuarios` (`id`,`nombre_usuario`,`email`,`password`) VALUES
(10, 'prueba1',  'prueba1@prueba.com',  '$2b$12$jaqw3PyzctUU93qYl/XvUOj04PEOZABz02WsF5twTVGLwF7UGtMm6'),
(11, 'prueba2',  'prueba2@prueba.com',  '$2b$12$GmD5XBfn0d/QZkulEFOyiuf9Wr/Do89r/l1o.McW.rZ3Od6bkPwz.'),
(12, 'prueba3',  'prueba3@prueba.com',  '$2b$12$3cQsSz75KedEejDRLtOUvuQKc7dxRe5bcSojJ8Wb3hO/4SVA6Vfvu'),
(13, 'prueba4',  'prueba4@prueba.com',  '$2b$12$up30OBqzPZJWF7KPXUC8leVRM3GiKyv9bQvY64fyy10QmhyfIUKXa'),
(14, 'prueba5',  'prueba5@prueba.com',  '$2b$12$NsC6MP9JAyU8Yed3F/c8/egBzkI66Xam.gLZu8nvh7DJ9TOjQzXKe'),
(15, 'prueba6',  'prueba6@prueba.com',  '$2b$12$.6npzxorqNK2zQ5hv/nk0edX0sHHLfme29WYTwlHQ0A4t2ZYwFkC6'),
(16, 'prueba7',  'prueba7@prueba.com',  '$2b$12$9UNWk5Ojv2hZOAkdfnZT5OBy9poZk3.vjT3V3y9KN7P0SKzzRQRMm'),
(17, 'prueba8',  'prueba8@prueba.com',  '$2b$12$esYmlTaBt.UBFo4GCc378e3O4QAtC88Bz2FU0/uQDSMrPzItUdGKm'),
(18, 'prueba9',  'prueba9@prueba.com',  '$2b$12$z5J145lWQtnRNFXTtFKRs.xVO4B.xasYB7z2E/mKnMh5FK6S5CWoq'),
(19, 'prueba10', 'prueba10@prueba.com', '$2b$12$Uuz4Iybqzx.vHepHkZ.YQO0NFapZoNxBcuTOAEjdrDHECMqnJAXNS'),
(20, 'Prueba11', 'prueba11@prueba.com', '$2b$12$mvEgTgcKXygvNplqLMCf0uUy8uuGkW21BwnaKmXmSoFU8QjeFMeie');

ALTER TABLE `usuarios` AUTO_INCREMENT = 21;

-- ── Juegos (biblioteca de cada usuario demo) ──────────────────────────────────
INSERT IGNORE INTO `juegos` (`id`,`igdb_id`,`titulo`,`cover_url`,`usuario_id`) VALUES
-- prueba1 (10)
(25,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  10),
(26,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  10),
(27,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 10),
(56,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  10),
(57,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  10),
(58,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  10),
(59,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  10),
(60,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 10),
(61,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 10),
(62,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  10),
(126, 119277, 'Genshin Impact',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coa9dy.jpg', 10),
(127, 1942,   'The Witcher 3: Wild Hunt','https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',10),
(128, 119133, 'Elden Ring',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg', 10),
(129, 25076,  'Red Dead Redemption 2','https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg', 10),
-- prueba2 (11)
(28,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  11),
(29,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  11),
(30,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  11),
(63,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  11),
(64,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  11),
(65,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 11),
(66,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  11),
(67,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 11),
(68,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 11),
(69,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  11),
(130, 119133, 'Elden Ring',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg', 11),
(131, 11133,  'Dark Souls III',       'https://images.igdb.com/igdb/image/upload/t_cover_big/cob9ed.jpg', 11),
(132, 549,    'God of War',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co3ddc.jpg', 11),
-- prueba3 (12)
(31,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  12),
(32,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  12),
(33,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 12),
(70,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  12),
(71,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  12),
(72,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  12),
(73,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 12),
(74,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  12),
(75,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 12),
(76,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  12),
(133, 80529,  'Hades',                'https://images.igdb.com/igdb/image/upload/t_cover_big/co4rs3.jpg', 12),
(134, 14593,  'Hollow Knight',        'https://images.igdb.com/igdb/image/upload/t_cover_big/cobfzp.jpg', 12),
(135, 17000,  'Stardew Valley',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coa93h.jpg', 12),
(157, 1184,   'World of Tanks',       'https://images.igdb.com/igdb/image/upload/t_cover_big/cob91n.jpg', 12),
-- prueba4 (13)
(34,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  13),
(35,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  13),
(36,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  13),
(77,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  13),
(78,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  13),
(79,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 13),
(80,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  13),
(81,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  13),
(82,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 13),
(83,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 13),
(136, 1942,   'The Witcher 3: Wild Hunt','https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',13),
(137, 25076,  'Red Dead Redemption 2','https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg', 13),
(138, 1877,   'Cyberpunk 2077',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coaih8.jpg', 13),
-- prueba5 (14)
(37,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 14),
(38,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 14),
(39,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  14),
(84,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  14),
(85,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  14),
(86,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  14),
(87,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  14),
(88,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  14),
(89,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 14),
(90,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  14),
(139, 549,    'God of War',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co3ddc.jpg', 14),
(140, 80529,  'Hades',                'https://images.igdb.com/igdb/image/upload/t_cover_big/co4rs3.jpg', 14),
(141, 353925, 'Among Us',             'https://images.igdb.com/igdb/image/upload/t_cover_big/coa8pi.jpg', 14),
-- prueba6 (15)
(40,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 15),
(41,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  15),
(42,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  15),
(91,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  15),
(92,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  15),
(93,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  15),
(94,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 15),
(95,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  15),
(96,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 15),
(97,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  15),
(142, 119133, 'Elden Ring',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg', 15),
(143, 11133,  'Dark Souls III',       'https://images.igdb.com/igdb/image/upload/t_cover_big/cob9ed.jpg', 15),
(144, 1942,   'The Witcher 3: Wild Hunt','https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',15),
-- prueba7 (16)
(43,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  16),
(44,  231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  16),
(45,  135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  16),
(98,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  16),
(99,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  16),
(100, 126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 16),
(101, 242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  16),
(102, 2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  16),
(103, 114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 16),
(104, 125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 16),
(145, 17000,  'Stardew Valley',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coa93h.jpg', 16),
(146, 14593,  'Hollow Knight',        'https://images.igdb.com/igdb/image/upload/t_cover_big/cobfzp.jpg', 16),
(147, 353925, 'Among Us',             'https://images.igdb.com/igdb/image/upload/t_cover_big/coa8pi.jpg', 16),
-- prueba8 (17)
(46,  242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  17),
(47,  126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 17),
(48,  134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  17),
(105, 231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  17),
(106, 135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  17),
(107, 115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  17),
(108, 2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  17),
(109, 114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 17),
(110, 125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 17),
(111, 123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  17),
(148, 25076,  'Red Dead Redemption 2','https://images.igdb.com/igdb/image/upload/t_cover_big/co1q1f.jpg', 17),
(149, 1877,   'Cyberpunk 2077',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coaih8.jpg', 17),
(150, 549,    'God of War',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co3ddc.jpg', 17),
-- prueba9 (18)
(49,  2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  18),
(50,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 18),
(51,  115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  18),
(112, 231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  18),
(113, 135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  18),
(114, 134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  18),
(115, 126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 18),
(116, 242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  18),
(117, 114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 18),
(118, 123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  18),
(151, 1942,   'The Witcher 3: Wild Hunt','https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',18),
(152, 80529,  'Hades',                'https://images.igdb.com/igdb/image/upload/t_cover_big/co4rs3.jpg', 18),
(153, 11133,  'Dark Souls III',       'https://images.igdb.com/igdb/image/upload/t_cover_big/cob9ed.jpg', 18),
-- prueba10 (19)
(52,  125174, 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 19),
(53,  114795, 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 19),
(54,  123,    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  19),
(119, 231090, 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  19),
(120, 135400, 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  19),
(121, 115,    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  19),
(122, 134709, 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  19),
(123, 126459, 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 19),
(124, 242408, 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  19),
(125, 2963,   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  19),
(154, 1877,   'Cyberpunk 2077',       'https://images.igdb.com/igdb/image/upload/t_cover_big/coaih8.jpg', 19),
(155, 14593,  'Hollow Knight',        'https://images.igdb.com/igdb/image/upload/t_cover_big/cobfzp.jpg', 19),
(156, 119133, 'Elden Ring',           'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg', 19),
(158, 131800, 'Call of Duty: Warzone','https://images.igdb.com/igdb/image/upload/t_cover_big/co20o8.jpg', 19);

ALTER TABLE `juegos` AUTO_INCREMENT = 159;

-- ── Reseñas ───────────────────────────────────────────────────────────────────
INSERT IGNORE INTO `resenas` (`id`,`usuario_id`,`juego_id`,`puntuacion`,`resena`) VALUES
-- prueba1 (10)
(25,  10, 25,  3.5, 'Entretenido pero le cuesta diferenciarse de lo que fue. Las temporadas ya no sorprenden como antes.'),
(26,  10, 26,  5.0, 'El juego que definió una generación. La libertad creativa que ofrece no tiene comparación posible.'),
(27,  10, 27,  0.5, 'Riot no sabe hacer videojuegos. Parad.'),
(56,  10, 56,  3.5, 'Muy adictivo cuando encuentras tu campeón principal, pero la curva inicial ahuyenta a mucha gente.'),
(57,  10, 57,  5.0, 'Un mundo abierto tan detallado que aún encuentras cosas nuevas después de cientos de horas.'),
(58,  10, 58,  4.5, 'Sigue siendo el referente del FPS competitivo. Décadas de refinamiento se notan en cada aspecto.'),
(59,  10, 59,  3.0, 'Profundísimo pero intimidante. Necesitas meses antes de entender qué está pasando en pantalla.'),
(60,  10, 60,  4.5, 'El movimiento más fluido de cualquier battle royale. El ping system cambió el género para siempre.'),
(61,  10, 61,  3.0, 'El paso a free-to-play fue una decepción. La experiencia se ha vuelto demasiado transaccional.'),
(62,  10, 62,  4.0, 'El padre de los MMORPG modernos. Su legado es enorme aunque mecánicamente haya envejecido.'),
(126, 10, 126, 1.0, 'Mal juego. Me aburre bastante.'),
(127, 10, 127, 5.0, 'Una obra maestra absoluta. El mundo de The Witcher 3 es el más vivo y detallado que he visto en un RPG.'),
(128, 10, 128, 4.5, 'Elden Ring redefinió el género. La exploración del mundo abierto es una experiencia única e irrepetible.'),
(129, 10, 129, 5.0, 'Red Dead 2 es cine interactivo. La historia de Arthur Morgan es de las más emotivas del videojuego.'),
-- prueba2 (11)
(28,  11, 28,  5.0, 'Imposible aburrirse. Es de esos juegos que puedes jugar de diez formas completamente distintas.'),
(29,  11, 29,  4.5, 'La historia con los tres protagonistas está entre las mejores narrativas de mundo abierto jamás hechas.'),
(30,  11, 30,  3.5, 'Admiro su profundidad pero es difícil comprometerse con el tiempo que exige dominarlo bien.'),
(63,  11, 63,  2.5, 'Ha traicionado su esencia original. Ahora es más una plataforma de eventos que un videojuego.'),
(64,  11, 64,  4.0, 'Cuando juegas con un buen equipo es de los juegos más satisfactorios que existen. Gran diseño.'),
(65,  11, 65,  4.0, 'El mejor FPS táctico free-to-play. Riot aprendió bien de los errores de la competencia.'),
(66,  11, 66,  4.5, 'La transición desde GO fue muy buena. La física mejorada hace que cada partida se sienta más real.'),
(67,  11, 67,  4.0, 'Un battle royale con carácter propio. Las leyendas tienen personalidades que te hacen identificarte.'),
(68,  11, 68,  3.5, 'Tiene buenas ideas pero Blizzard no ha sabido comunicar bien el valor de sus actualizaciones.'),
(69,  11, 69,  4.5, 'Las expansiones recientes han devuelto el alma al juego. Si dejaste WoW hace años, es buen momento.'),
(130, 11, 130, 5.0, 'El mejor soulslike que existe. La sensación de descubrir el mapa poco a poco es adictiva y gratificante.'),
(131, 11, 131, 4.0, 'Dark Souls III es el más accesible de la trilogía. Los jefes son increíbles aunque los niveles no tanto.'),
(132, 11, 132, 4.5, 'God of War 2018 es impresionante. El cambio de cámara y el arco narrativo de Kratos y Atreus es brillante.'),
-- prueba3 (12)
(31,  12, 31,  3.0, 'El juego es brillante pero su comunidad es uno de los entornos más hostiles del gaming online.'),
(32,  12, 32,  4.5, 'El sistema de economía por rondas sigue siendo brillante. Cada ronda es un problema a resolver.'),
(33,  12, 33,  4.0, 'Las temporadas han aportado mapas y leyendas de gran calidad. Mantiene el nivel de forma consistente.'),
(70,  12, 70,  4.0, 'Sigue siendo referencia en el género. Las mecánicas de construcción lo diferencian de todo lo demás.'),
(71,  12, 71,  4.5, 'Un clásico atemporal. Cada actualización añade más profundidad sin perder lo que lo hizo grande.'),
(72,  12, 72,  5.0, 'Rockstar creó un mundo vivo que sigue siendo difícil de superar más de una década después.'),
(73,  12, 73,  3.5, 'Bueno pero demasiado similar a otros FPS tácticos. No termina de encontrar su voz propia.'),
(74,  12, 74,  4.5, 'Si le dedicas el tiempo que merece, es el MOBA más recompensante que existe. Sin competencia.'),
(75,  12, 75,  4.0, 'Los modos arcade y el diseño de héroes siguen siendo lo más sólido del juego. Merece más crédito.'),
(76,  12, 76,  3.5, 'Un legado enorme pero el modelo de suscripción ya no se sostiene frente a la competencia gratuita.'),
(133, 12, 133, 5.0, 'Hades es el roguelite perfecto. Cada run es diferente y la historia se desarrolla de forma muy inteligente.'),
(134, 12, 134, 4.5, 'Hollow Knight tiene el mejor worldbuilding de cualquier metroidvania que he jugado. Oscuro y precioso.'),
(135, 12, 135, 4.5, 'Stardew Valley es terapéutico. No hay otro juego que me relaje tanto después de un día complicado.'),
(158, 12, 157, 2.5, 'Juego bastante normalito. Mediocre.'),
-- prueba4 (13)
(34,  13, 34,  4.5, 'El online tiene contenido para años. Siempre hay algo nuevo que hacer en el mundo de Los Santos.'),
(35,  13, 35,  4.5, 'El juego que popularizó el battle royale para el gran público. Su impacto cultural es innegable.'),
(36,  13, 36,  4.0, 'WoW Classic demostró que la nostalgia tiene un valor enorme. La comunidad clásica es increíble.'),
(77,  13, 77,  5.0, 'No existe otro juego con esta capacidad de adaptarse a cualquier tipo de jugador. Es único.'),
(78,  13, 78,  4.0, 'Los mundiales de League son el mejor espectáculo del esport. El diseño competitivo es muy sólido.'),
(79,  13, 79,  4.5, 'Los mapas están diseñados con una precisión que pocas veces se ve en el FPS táctico moderno.'),
(80,  13, 80,  3.5, 'Sigue siendo muy bueno pero todavía le faltan algunas características que tenía Counter-Strike GO.'),
(81,  13, 81,  5.0, 'El torneo internacional es uno de los mejores eventos deportivos del mundo, dentro o fuera del gaming.'),
(82,  13, 82,  3.5, 'Las últimas temporadas han perdido el ritmo. El contenido se siente menos inspirado que antes.'),
(83,  13, 83,  2.5, 'Las micro-transacciones excesivas y la eliminación del modo competitivo de OW1 fue imperdonable.'),
(136, 13, 136, 4.5, 'Geralt es uno de los mejores protagonistas de RPG. Las decisiones morales tienen peso real en el mundo.'),
(137, 13, 137, 5.0, 'El mejor mundo abierto jamás creado. Los detalles de RDR2 son imposibles de creer la primera vez que juegas.'),
(138, 13, 138, 3.5, 'Cyberpunk prometía más de lo que entregó en lanzamiento. Con parches ha mejorado mucho pero tardó demasiado.'),
-- prueba5 (14)
(37,  14, 37,  4.5, 'El sistema de habilidades complementa el gunplay de forma muy elegante. Está muy bien equilibrado.'),
(38,  14, 38,  4.0, 'El 5v5 ha mejorado enormemente el ritmo. Los roles tienen más impacto real en el resultado de la partida.'),
(39,  14, 39,  4.0, 'El ranking es muy motivador. La mejora personal es tangible y cada victoria se siente merecida.'),
(84,  14, 84,  4.0, 'Las colaboraciones con marcas y música lo mantienen fresco. Es un fenómeno cultural más que un juego.'),
(85,  14, 85,  4.5, 'Los mods lo convierten en un juego diferente cada vez. La comunidad creativa es extraordinaria.'),
(86,  14, 86,  4.5, 'El diseño de campeones nuevos es cada vez más detallado e inventivo. Un trabajo artístico notable.'),
(87,  14, 87,  4.0, 'Los mods en PC multiplican el contenido de forma increíble. Nunca te quedas sin cosas que hacer.'),
(88,  14, 88,  4.0, 'La cantidad de héroes y sus interacciones hacen que ninguna partida sea igual. Inagotable.'),
(89,  14, 89,  4.5, 'El gunplay tiene el mejor feedback de impactos del género. Cada arma se siente diferente y satisfactoria.'),
(90,  14, 90,  3.5, 'Históricamente importantísimo pero la competencia F2P actual ofrece experiencias más actualizadas.'),
(139, 14, 139, 5.0, 'God of War es el ejemplo perfecto de cómo reinventar una franquicia sin traicionar su esencia original.'),
(140, 14, 140, 4.5, 'El sistema de combate de Hades es tan satisfactorio que no te importa morir para empezar otra vez.'),
(141, 14, 141, 3.0, 'Among Us es divertido en buena compañía pero su vida útil es corta. No aguanta muchas sesiones seguidas.'),
-- prueba6 (15)
(40,  15, 40,  5.0, 'El mejor battle royale del mercado en términos de gameplay puro. Las leyendas tienen sinergia real.'),
(41,  15, 41,  4.5, 'La escena competitiva de LoL sigue siendo la más emocionante del esport. Los Worlds son épicos.'),
(42,  15, 42,  4.0, 'El sistema de ítems más profundo del género MOBA. Cada partida te obliga a adaptar tu build.'),
(91,  15, 91,  3.0, 'La nostalgia del capítulo 1 no regresa. Se ha convertido en otra cosa que no tiene el mismo alma.'),
(92,  15, 92,  5.0, 'El juego más influyente de la historia reciente del videojuego. Su impacto es imposible de medir.'),
(93,  15, 93,  5.0, 'Maestría técnica y narrativa. Treinta años y sigue siendo uno de los mejores mundos abiertos jamás creados.'),
(94,  15, 94,  5.0, 'El FPS táctico F2P definitivo. Riot ha pulido cada mecánica hasta dejarla en su punto óptimo.'),
(95,  15, 95,  4.0, 'El impacto del Counter-Strike en la cultura gamer es incalculable. Ha definido décadas de FPS.'),
(96,  15, 96,  3.5, 'Buen juego pero la dirección de Blizzard lo ha llevado por un camino que decepciona a los veteranos.'),
(97,  15, 97,  4.5, 'Las raids en grupo siguen siendo la mejor experiencia cooperativa que ofrece un MMO actualmente.'),
(142, 15, 142, 4.5, 'El open world de Elden Ring cambia por completo la fórmula soulslike. Explorar es su mayor acierto.'),
(143, 15, 143, 4.5, 'Los jefes de Dark Souls III son algunos de los mejores diseñados en la historia del género de acción.'),
(144, 15, 144, 5.0, 'Nada en el RPG occidental se acerca a The Witcher 3. El nivel de escritura de sus quests secundarias es asombroso.'),
-- prueba7 (16)
(43,  16, 43,  3.5, 'Los MMOs modernos ofrecen más contenido por menos precio. WoW vive del legado más que de la calidad.'),
(44,  16, 44,  4.0, 'Accesible y con una identidad visual muy reconocible. Perfecto para partidas rápidas con amigos.'),
(45,  16, 45,  5.0, 'Mi juego de infancia. Vuelvo a él cada año y siempre encuentro algo nuevo que explorar o construir.'),
(98,  16, 98,  2.5, 'La toxicidad endémica de su comunidad hace que sea difícil recomendar el juego sin advertencias.'),
(99,  16, 99,  4.5, 'El nivel de detalle en el mundo de GTA V es impresionante. Los pequeños detalles hacen el juego.'),
(100, 16, 100, 4.0, 'Muy motivador mejorar en rangos. La diferencia entre un jugador nuevo y uno experto es enorme.'),
(101, 16, 101, 5.0, 'El mejor FPS que he jugado. Exige mucho pero recompensa cada hora de entrenamiento invertida.'),
(102, 16, 102, 3.5, 'Prefiero League como MOBA del día a día. Dota es mejor en papel pero demasiado exigente en práctica.'),
(103, 16, 103, 4.0, 'El sistema de ping sigue siendo la mejor innovación que ha habido en el género battle royale.'),
(104, 16, 104, 4.5, 'El formato 5v5 le sienta fenomenal. Las partidas son más dinámicas y cada jugador tiene más peso.'),
(145, 16, 145, 5.0, 'Stardew Valley es magia pura. Es el juego que más horas me ha robado sin que me diera cuenta en absoluto.'),
(146, 16, 146, 4.0, 'Hollow Knight es duro pero justo. Su atmósfera oscura y su música son de las mejores del género indie.'),
(147, 16, 147, 3.5, 'Among Us funcionó muy bien como fenómeno social. Está bien diseñado para lo que pretende ser.'),
-- prueba8 (17)
(46,  17, 46,  5.0, 'Nada en el FPS competitivo se acerca a Counter-Strike en términos de precisión y diseño de mapas.'),
(47,  17, 47,  4.0, 'Valve y Riot han tomado caminos distintos y Valorant ha demostrado que su enfoque funciona muy bien.'),
(48,  17, 48,  3.5, 'Sigue siendo muy bueno pero el tiempo pasa y se nota. Necesita una entrega nueva urgentemente.'),
(105, 17, 105, 2.5, 'El juego que fue no existe. Lo que queda es un escaparate de colaboraciones sin alma jugable real.'),
(106, 17, 106, 4.0, 'La cantidad de contenido que genera la comunidad modding es simplemente increíble. Interminable.'),
(107, 17, 107, 3.5, 'Cuando estás en racha con el equipo es increíble. El problema es que eso ocurre menos de lo deseable.'),
(108, 17, 108, 4.5, 'Inagotable en profundidad. El número de héroes y combinaciones posibles es prácticamente infinito.'),
(109, 17, 109, 4.5, 'Kings Canyon y World Edge siguen siendo algunos de los mejores mapas del género. Diseño excelente.'),
(110, 17, 110, 3.0, 'Quitaron características del primer Overwatch sin compensar adecuadamente a los jugadores leales.'),
(111, 17, 111, 4.0, 'WoW Classic es una experiencia que todo gamer debería probar aunque sea una vez en su vida.'),
(148, 17, 148, 4.5, 'Rockstar nunca decepciona. La atención al detalle en RDR2 es enfermiza en el mejor sentido posible.'),
(149, 17, 149, 4.5, 'Cyberpunk 2077 en su estado actual es un juegazo. La historia y Night City son de primer nivel absoluto.'),
(150, 17, 150, 4.5, 'El combate con el hacha y los escudos en God of War es satisfactorio como pocos sistemas de acción.'),
-- prueba9 (18)
(49,  18, 49,  4.5, 'El MOBA más estratégico que existe. Si buscas profundidad táctica real, nada se le acerca.'),
(50,  18, 50,  3.5, 'Hay buenas ideas pero la ejecución general deja la sensación de un juego que no termina de cuajar.'),
(51,  18, 51,  3.0, 'El juego en sí merece más nota pero la comunidad y el servicio de soporte son una decepción constante.'),
(112, 18, 112, 3.0, 'Ha perdido la identidad que lo hizo especial. Ahora compite con otros battle royales sin diferenciarse.'),
(113, 18, 113, 5.0, 'No existe un techo de contenido. Puedes invertir miles de horas y siempre habrá algo nuevo que hacer.'),
(114, 18, 114, 4.5, 'La narrativa de GTA V sigue siendo un referente absoluto de cómo contar historias en mundo abierto.'),
(115, 18, 115, 3.0, 'Tiene potencial pero la falta de rotación de contenido hace que se vuelva repetitivo demasiado rápido.'),
(116, 18, 116, 4.5, 'La curva de aprendizaje es brutal pero gratificante. Cada nuevo rango conseguido es un logro real.'),
(117, 18, 117, 4.5, 'Las habilidades de las leyendas crean combinaciones en equipo muy satisfactorias de ejecutar bien.'),
(118, 18, 118, 4.5, 'Décadas de lore construido con cuidado. El universo de Warcraft es uno de los más ricos del gaming.'),
(151, 18, 151, 4.5, 'La expansión Blood and Wine de The Witcher 3 vale por sí sola más que muchos juegos completos del mercado.'),
(152, 18, 152, 4.0, 'Hades tiene una narrativa sorprendentemente buena para ser un roguelite. Los personajes tienen mucha profundidad.'),
(153, 18, 153, 3.5, 'Dark Souls III es muy bueno pero sus niveles no alcanzan el nivel de brillantez del Souls original.'),
-- prueba10 (19)
(52,  19, 52,  4.5, 'Los héroes están mejor equilibrados que nunca y el modo competitivo ha madurado mucho. Recomendable.'),
(53,  19, 53,  3.5, 'Bueno pero le cuesta mantener la calidad del lanzamiento. Las últimas temporadas han sido irregulares.'),
(54,  19, 54,  5.0, 'Ningún MMO ha creado un universo tan rico y habitado. WoW es historia viva del videojuego.'),
(119, 19, 119, 5.0, 'El battle royale que lo cambió todo. Independientemente de gustos personales, su impacto es histórico.'),
(120, 19, 120, 4.5, 'Un fenómeno cultural que trasciende el videojuego. Generaciones completas han crecido con Minecraft.'),
(121, 19, 121, 4.0, 'La constancia en actualizaciones y la escena competitiva hacen de LoL un juego siempre relevante.'),
(122, 19, 122, 4.0, 'Un mundo abierto que todavía sirve de referencia para muchos estudios que hacen juegos del género.'),
(123, 19, 123, 3.5, 'Funciona muy bien pero le cuesta diferenciarse lo suficiente de CS para justificar su existencia propia.'),
(124, 19, 124, 4.0, 'Counter-Strike es una institución del gaming competitivo. CS2 respeta ese legado con acierto.'),
(125, 19, 125, 4.5, 'El mejor MOBA que existe en términos de profundidad pura. Los International son espectaculares.'),
(154, 19, 154, 4.0, 'El Night City de Cyberpunk es el mejor mundo futurista de un videojuego. La ambientación es perfecta.'),
(155, 19, 155, 5.0, 'Hollow Knight es una obra de arte independiente. Todo en él, desde el diseño hasta la música, es perfecto.'),
(156, 19, 156, 4.0, 'Elden Ring es maravilloso pero exige paciencia. Cuando haces clic con él no puedes parar de explorar.'),
(159, 19, 158, 4.5, 'FDASFSFAFAAFAFAFAAAAAAAFFFFFFF');

ALTER TABLE `resenas` AUTO_INCREMENT = 160;

-- ── Favoritos destacados ──────────────────────────────────────────────────────
INSERT IGNORE INTO `favoritos_destacados` (`id`,`usuario_id`,`igdb_id`,`titulo`,`cover_url`,`orden`) VALUES
(29, 10, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  0),
(30, 10, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 1),
(31, 10, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  2),
(32, 10, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  3),
(33, 11, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  0),
(34, 11, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  1),
(35, 11, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  2),
(36, 12, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  0),
(37, 12, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  1),
(38, 12, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 2),
(39, 12, '2963',   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  3),
(40, 13, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  0),
(41, 13, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  1),
(42, 13, '231090', 'Fortnite',             'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg',  2),
(43, 14, '126459', 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 0),
(44, 14, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  1),
(45, 14, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 2),
(46, 14, '115',    'League of Legends',    'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg',  3),
(47, 15, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 0),
(48, 15, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  1),
(49, 15, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  2),
(50, 15, '126459', 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 3),
(51, 16, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  0),
(52, 16, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  1),
(53, 16, '123',    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  2),
(54, 17, '242408', 'Counter-Strike 2',     'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg',  0),
(55, 17, '126459', 'Valorant',             'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg', 1),
(56, 17, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 2),
(57, 17, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  3),
(58, 18, '2963',   'Dota 2',               'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg',  0),
(59, 18, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 1),
(60, 18, '134709', 'Grand Theft Auto V',   'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg',  2),
(61, 19, '114795', 'Apex Legends',         'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg', 0),
(62, 19, '123',    'World of Warcraft',    'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg',  1),
(63, 19, '135400', 'Minecraft',            'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg',  2),
(64, 19, '125174', 'Overwatch 2',          'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg', 3);

ALTER TABLE `favoritos_destacados` AUTO_INCREMENT = 65;

-- ── Listas ────────────────────────────────────────────────────────────────────
INSERT IGNORE INTO `listas` (`id`,`usuario_id`,`nombre`,`descripcion`) VALUES
(4,  10, 'Los must-play de mi vida',  'Los juegos que todo gamer debería haber jugado al menos una vez.'),
(5,  11, 'FPS que no me canso',       'Shooters a los que vuelvo una y otra vez sin importar el tiempo.'),
(6,  12, 'MOBAs y estrategia',        'Para cuando quiero pensar de verdad antes de cada movimiento.'),
(7,  13, 'Juegos que me marcaron',    'Los que cambiaron mi forma de ver los videojuegos para siempre.'),
(8,  14, 'Competitivos de cabecera',  'Mi lista de juegos para cuando quiero ganar a toda costa.'),
(9,  15, 'Battle royales favoritos',  'El género que más disfruto cuando quiero adrenalina pura.'),
(10, 16, 'Clásicos imprescindibles',  'Juegos que todo jugador debería conocer por su importancia histórica.'),
(11, 17, 'Solo FPS',                  'Mi género favorito, en el que más horas he invertido a lo largo de años.'),
(12, 18, 'Estrategia y MOBA',         'Juegos donde el cerebro trabaja más que los reflejos.'),
(13, 19, 'Comunidades enormes',       'Juegos que disfruto más por su comunidad que por el juego en sí.');

ALTER TABLE `listas` AUTO_INCREMENT = 14;

-- ── Lista_juegos ──────────────────────────────────────────────────────────────
INSERT IGNORE INTO `lista_juegos` (`id`,`lista_id`,`igdb_id`,`titulo`,`cover_url`) VALUES
(6,  4,  '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(7,  4,  '134709', 'Grand Theft Auto V', 'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg'),
(8,  4,  '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(9,  4,  '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(10, 5,  '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(11, 5,  '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(12, 5,  '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(13, 5,  '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(14, 6,  '115',    'League of Legends',  'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg'),
(15, 6,  '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(16, 6,  '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(17, 7,  '134709', 'Grand Theft Auto V', 'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg'),
(18, 7,  '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(19, 7,  '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(20, 7,  '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(21, 8,  '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(22, 8,  '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(23, 8,  '115',    'League of Legends',  'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg'),
(24, 8,  '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(25, 9,  '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(26, 9,  '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(27, 9,  '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(28, 10, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(29, 10, '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(30, 10, '134709', 'Grand Theft Auto V', 'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg'),
(31, 10, '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(32, 11, '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(33, 11, '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(34, 11, '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(35, 11, '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(36, 12, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(37, 12, '115',    'League of Legends',  'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg'),
(38, 12, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(39, 13, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(40, 13, '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(41, 13, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(42, 13, '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg');

ALTER TABLE `lista_juegos` AUTO_INCREMENT = 43;

-- ── Pendientes ────────────────────────────────────────────────────────────────
INSERT IGNORE INTO `pendientes` (`id`,`usuario_id`,`igdb_id`,`titulo`,`cover_url`) VALUES
(17, 10, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(18, 10, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(19, 10, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(48, 10, '119133', 'Elden Ring',         'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg'),
(20, 11, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(21, 11, '115',    'League of Legends',  'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg'),
(22, 11, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(23, 12, '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(24, 12, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(25, 12, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(26, 13, '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(27, 13, '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(28, 13, '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(29, 14, '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(30, 14, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(31, 14, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(32, 15, '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(33, 15, '134709', 'Grand Theft Auto V', 'https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg'),
(34, 15, '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(35, 16, '126459', 'Valorant',           'https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg'),
(36, 16, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(37, 16, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(38, 17, '115',    'League of Legends',  'https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg'),
(39, 17, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg'),
(40, 17, '123',    'World of Warcraft',  'https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg'),
(41, 18, '231090', 'Fortnite',           'https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg'),
(42, 18, '114795', 'Apex Legends',       'https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg'),
(43, 18, '125174', 'Overwatch 2',        'https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg'),
(44, 19, '135400', 'Minecraft',          'https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg'),
(45, 19, '242408', 'Counter-Strike 2',   'https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg'),
(46, 19, '2963',   'Dota 2',             'https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg');

ALTER TABLE `pendientes` AUTO_INCREMENT = 49;

SET FOREIGN_KEY_CHECKS = 1;
