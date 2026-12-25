
CREATE DATABASE IF NOT EXISTS vaani_ai_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_0900_ai_ci;

USE vaani_ai_db;


CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    password_changed_at DATETIME NULL
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS user_preferences (
    user_id BIGINT UNSIGNED PRIMARY KEY,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
    voice_agent VARCHAR(30) NOT NULL DEFAULT 'friendly',
    speech_speed DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    communication_style VARCHAR(20) NOT NULL DEFAULT 'simple',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_preferences_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS interaction_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    operation VARCHAR(30) NOT NULL,
    source_language VARCHAR(10) NULL,
    target_language VARCHAR(10) NULL,
    input_text MEDIUMTEXT NOT NULL,
    output_text MEDIUMTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_history_user_created (user_id, created_at),

    CONSTRAINT fk_history_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE USER IF NOT EXISTS 'vaani_app'@'localhost'
IDENTIFIED BY 'VaaniLocal2026';

ALTER USER 'vaani_app'@'localhost'
IDENTIFIED BY 'VaaniLocal2026';



GRANT ALL PRIVILEGES ON vaani_ai_db.*
TO 'vaani_app'@'localhost';

FLUSH PRIVILEGES;



SHOW DATABASES;

USE vaani_ai_db;

SHOW TABLES;

DESCRIBE users;
DESCRIBE user_preferences;
DESCRIBE interaction_history;


SELECT user, host
FROM mysql.user
WHERE user = 'vaani_app';


