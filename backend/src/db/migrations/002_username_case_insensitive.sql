-- Usernames are unique ignoring upper/lower case, like emails, so "Pratham"
-- and "pratham" cannot be two different accounts (R01.1).
-- 001 is already applied on existing databases, so a change is a new file:
-- applied migrations are never edited.
ALTER TABLE app_user DROP CONSTRAINT app_user_username_key;
CREATE UNIQUE INDEX app_user_username_unique ON app_user (lower(username));
