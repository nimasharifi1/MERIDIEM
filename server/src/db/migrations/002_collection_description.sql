-- Collections get a longer description (shown on the collection page).
ALTER TABLE collections ADD COLUMN description TEXT NOT NULL DEFAULT '';