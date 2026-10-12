-- What a meal entry was (October 2026). Additive only.
--
-- The Calories page became a food diary: a food is searched (the USDA's list kept in the app,
-- or Open Food Facts online), weighed, and filed under a meal. An entry keeps the grams of
-- protein, fat and carbohydrate, how much was eaten and as what measure, where the food came
-- from and the meal. Older entries and quick adds have calories alone, and read NULL here.
ALTER TABLE meals ADD COLUMN protein REAL;
ALTER TABLE meals ADD COLUMN fat REAL;
ALTER TABLE meals ADD COLUMN carbs REAL;
ALTER TABLE meals ADD COLUMN grams REAL;
ALTER TABLE meals ADD COLUMN portion TEXT;
ALTER TABLE meals ADD COLUMN food TEXT;
ALTER TABLE meals ADD COLUMN slot TEXT;
