-- What kind of thing a quit is (October 2026). Additive only.
--
-- One of the common kinds picked from photographs on the Quit sheet (smoking, alcohol,
-- porn and the rest, `QUIT_KINDS`), or NULL for one typed by hand. Older quits read NULL.
ALTER TABLE quits ADD COLUMN kind TEXT;
