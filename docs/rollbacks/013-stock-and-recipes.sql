-- Undoes step 13 in src/db/migrations.ts. This deletes all recipes and the buying
-- history, so save a backup from Settings first. Stock that has not run out goes back
-- to the grocery list as bought. Meals stay, without their recipes.
-- Run it in one transaction, on a copy of the database first.
INSERT INTO groceries (title, amount, done) SELECT title, amount, 1 FROM stock WHERE level <> 'out';
DROP TABLE meal_recipes;
DROP TABLE recipe_items;
DROP TABLE recipes;
DROP TABLE purchases;
DROP TABLE stock;
PRAGMA user_version = 12;
