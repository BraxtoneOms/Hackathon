CREATE DATABASE recipe_recommender CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'recipe_user'@'localhost' IDENTIFIED BY 'strong_password';
GRANT ALL PRIVILEGES ON recipe_recommender.* TO 'recipe_user'@'localhost';
FLUSH PRIVILEGES;
