-- SideQuest initial schema (System Design §6).
-- Rules that the database can guarantee are written as constraints here,
-- so that even a bug in the application code cannot break them.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- for gen_random_uuid()

-- R01: accounts --------------------------------------------------------------
CREATE TABLE app_user (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username       text NOT NULL UNIQUE CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),   -- R01.1
  email          text NOT NULL,
  password_hash  text NOT NULL,                                                   -- Argon2id (R01.2)
  role           text NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  active         boolean NOT NULL DEFAULT true,                                   -- R01.5
  display_name   text NOT NULL DEFAULT '' CHECK (char_length(display_name) <= 50),
  bio            text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300),
  preferred_area text NOT NULL DEFAULT '' CHECK (char_length(preferred_area) <= 80),
  created_at     timestamptz NOT NULL DEFAULT now()
);
-- Emails are unique ignoring upper/lower case.
CREATE UNIQUE INDEX app_user_email_unique ON app_user (lower(email));

-- Failed logins, used for the "5 failures in 15 minutes" lockout (R01.3).
CREATE TABLE login_failure (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
  failed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_failure_user_time ON login_failure (user_id, failed_at);

-- Server-side sessions (R01.3). Layout required by connect-pg-simple.
CREATE TABLE session (
  sid    varchar NOT NULL PRIMARY KEY,
  sess   json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX session_expire ON session (expire);

-- R01.6: categories (never deleted, only deactivated) ------------------------
CREATE TABLE category (
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name    text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40),
  active  boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX category_name_unique ON category (lower(name));

INSERT INTO category (name) VALUES
  ('Exploration'), ('Photography'), ('Culture'), ('Puzzle'), ('Creative Challenge');

-- R02: missions --------------------------------------------------------------
CREATE TABLE mission (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id             uuid NOT NULL REFERENCES app_user (id),
  category_id            uuid NOT NULL REFERENCES category (id),
  title                  text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  presentation           text NOT NULL CHECK (char_length(presentation) BETWEEN 20 AND 600),
  mode                   text NOT NULL CHECK (mode IN ('standard', 'secret_timed')),
  duration_minutes       integer,
  latitude               double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude              double precision CHECK (longitude BETWEEN -180 AND 180),
  min_completed_missions integer NOT NULL DEFAULT 0 CHECK (min_completed_missions >= 0),
  min_account_age_days   integer NOT NULL DEFAULT 0 CHECK (min_account_age_days >= 0),
  conditions_note        text NOT NULL DEFAULT '' CHECK (char_length(conditions_note) <= 300),
  status                 text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'withdrawn')),
  acceptance_count       integer NOT NULL DEFAULT 0 CHECK (acceptance_count >= 0),       -- DR-2
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  -- R02.1: secret timed needs 5–1440 minutes; standard has no duration.
  CHECK (
    (mode = 'secret_timed' AND duration_minutes BETWEEN 5 AND 1440)
    OR (mode = 'standard' AND duration_minutes IS NULL)
  ),
  -- Latitude and longitude are both present or both absent.
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX mission_status ON mission (status);
CREATE INDEX mission_creator ON mission (creator_id);

CREATE TABLE objective (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id        uuid NOT NULL REFERENCES mission (id) ON DELETE CASCADE,
  position          integer NOT NULL CHECK (position BETWEEN 1 AND 10),                  -- 1–10 objectives
  description       text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 300),
  proof_requirement text NOT NULL CHECK (proof_requirement IN ('none', 'text', 'image', 'text_or_image')),
  UNIQUE (mission_id, position)
);

-- R04/R05: one user's attempt at one mission ----------------------------------
CREATE TABLE mission_instance (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id   uuid NOT NULL REFERENCES mission (id),
  user_id      uuid NOT NULL REFERENCES app_user (id),
  state        text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'completed', 'abandoned', 'expired')),
  started_at   timestamptz NOT NULL DEFAULT now(),   -- set by the server, never the client (R04.4)
  deadline_at  timestamptz,                          -- NULL for standard missions (A-10)
  ended_at     timestamptz,
  score        integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  warning_sent boolean NOT NULL DEFAULT false        -- five-minute warning (R06.3)
);
-- DR-4: at most one active and one completed instance per user and mission.
CREATE UNIQUE INDEX instance_one_active    ON mission_instance (user_id, mission_id) WHERE state = 'active';
CREATE UNIQUE INDEX instance_one_completed ON mission_instance (user_id, mission_id) WHERE state = 'completed';
-- Used by the expiry job (R04.5).
CREATE INDEX instance_active_deadline ON mission_instance (deadline_at) WHERE state = 'active';

CREATE TABLE objective_progress (
  instance_id  uuid NOT NULL REFERENCES mission_instance (id) ON DELETE CASCADE,
  objective_id uuid NOT NULL REFERENCES objective (id),
  verified_at  timestamptz NOT NULL DEFAULT now(),
  note         text CHECK (char_length(note) BETWEEN 1 AND 500),   -- R05.2
  image_path   text,
  note_hash    text,
  image_hash   text,
  PRIMARY KEY (instance_id, objective_id)                          -- counted once (R05.5)
);
-- R05.3: the same note or image cannot be reused within one instance.
CREATE UNIQUE INDEX progress_unique_note  ON objective_progress (instance_id, note_hash)  WHERE note_hash  IS NOT NULL;
CREATE UNIQUE INDEX progress_unique_image ON objective_progress (instance_id, image_hash) WHERE image_hash IS NOT NULL;

-- R06: notifications ----------------------------------------------------------
CREATE TABLE notification (
  id          bigserial PRIMARY KEY,                -- increasing: also the SSE event id
  user_id     uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
  type        text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz
);
CREATE INDEX notification_user ON notification (user_id, id);
