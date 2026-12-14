// Demo data: the administrator, 3 users and 12 missions around Naples.
// Safe to run again: existing users and missions (same title) are skipped.
//   npm run seed                                   (local)
//   docker compose exec backend node src/db/seed.js (Docker)
// Development passwords only; they are listed in the README.
import { fileURLToPath } from "node:url";
import { pool, withTransaction } from "./pool.js";
import { hashPassword } from "../auth/passwords.js";
import { seedAdmin } from "./seed-admin.js";
import { missionRepository } from "../repositories/missionRepository.js";

const users = [
  { username: "alice", email: "alice@sidequest.local", password: "Alice-pass1",
    display_name: "Alice", bio: "Erasmus student, loves photography.", preferred_area: "Centro storico" },
  { username: "bruno", email: "bruno@sidequest.local", password: "Bruno-pass1",
    display_name: "Bruno", bio: "Born in Naples. Knows every staircase.", preferred_area: "Vomero" },
  { username: "chiara", email: "chiara@sidequest.local", password: "Chiara-pass1",
    display_name: "Chiara", bio: "Puzzle maker and runner.", preferred_area: "Chiaia" },
];

const o = (description, proof_requirement) => ({ description, proof_requirement });

// [creator, category, status, mission]
const missions = [
  ["alice", "Photography", "published", {
    title: "Piazza del Plebiscito panorama",
    presentation: "Capture the biggest square in Naples from three different angles and test an old local legend about walking blindfolded between the statues.",
    mode: "standard", latitude: 40.8359, longitude: 14.2488,
    objectives: [
      o("Photograph the colonnade of San Francesco di Paola", "image"),
      o("Find the two equestrian statues and write who they depict", "text"),
      o("Walk from the palace towards the church with your eyes closed and describe where you ended up", "text_or_image"),
    ],
  }],
  ["bruno", "Culture", "published", {
    title: "The legend of Castel dell'Ovo",
    presentation: "A short timed walk around the oldest castle of Naples. The objectives are revealed one at a time: be ready to look for details.",
    mode: "secret_timed", duration_minutes: 30, latitude: 40.8282, longitude: 14.2475,
    objectives: [
      o("Photograph the bridge that leads to the castle entrance", "image"),
      o("Find out what, according to legend, Virgil hid inside the castle, and write it", "text"),
      o("From the upper terrace, photograph Mount Vesuvius", "image"),
    ],
  }],
  ["alice", "Exploration", "published", {
    title: "Spaccanapoli in a straight line",
    presentation: "Walk the long straight street that cuts the old town in two, from Piazza del Gesù towards Via San Biagio dei Librai, and stop at three landmarks.",
    mode: "standard", latitude: 40.8486, longitude: 14.2547,
    objectives: [
      o("Photograph the obelisk in Piazza del Gesù Nuovo", "image"),
      o("Find the entrance of the Santa Chiara cloister and write its opening time", "text"),
      o("Try a sfogliatella and describe it in one sentence or a photo", "text_or_image"),
    ],
  }],
  ["chiara", "Creative Challenge", "published", {
    title: "Figurines of San Gregorio Armeno",
    presentation: "The street of the nativity-scene artisans hides surprising figurines. A timed creative hunt: the objectives appear one after another.",
    mode: "secret_timed", duration_minutes: 45, latitude: 40.8502, longitude: 14.2573,
    objectives: [
      o("Find a figurine of a famous modern person and photograph it", "image"),
      o("Invent a short story (3 sentences) about that figurine", "text"),
      o("Photograph the most unusual handmade object you can find", "image"),
    ],
  }],
  ["chiara", "Puzzle", "published", {
    title: "Underground Naples riddle",
    presentation: "Four quick clues around Piazza San Gaetano, above the ancient Greek-Roman city. Twenty minutes: think fast.",
    mode: "secret_timed", duration_minutes: 20, latitude: 40.8509, longitude: 14.2569,
    conditions_note: "Stay on public streets; no ticket is needed.",
    objectives: [
      o("Count the steps leading up to San Paolo Maggiore and write the number", "text"),
      o("Photograph the sign at the entrance of Napoli Sotterranea", "image"),
      o("Find a street shrine (edicola votiva) and describe it", "text_or_image"),
      o("Write the name of the ancient Greek road under your feet", "text"),
    ],
  }],
  ["bruno", "Culture", "published", {
    title: "Archaeological Museum hunt",
    presentation: "Visit the National Archaeological Museum and find two of its most famous pieces. Requires one completed mission, so start with an easier one.",
    mode: "standard", latitude: 40.8536, longitude: 14.2505, min_completed_missions: 1,
    objectives: [
      o("Photograph the museum facade from Piazza Museo", "image"),
      o("Write the name of the large mosaic showing a battle of Alexander the Great", "text"),
    ],
  }],
  ["bruno", "Photography", "published", {
    title: "Castel Sant'Elmo viewpoint",
    presentation: "Ride a funicular up to Vomero and photograph the whole gulf from the star-shaped fortress on top of the hill.",
    mode: "standard", latitude: 40.8436, longitude: 14.2389,
    objectives: [
      o("Ride one of the funiculars up to Vomero", "none"),
      o("Photograph the city and the gulf from the ramparts", "image"),
    ],
  }],
  ["chiara", "Exploration", "published", {
    title: "Lungomare sunset run",
    presentation: "A timed run along the seafront from Castel dell'Ovo towards Mergellina. Each checkpoint unlocks the next one.",
    mode: "secret_timed", duration_minutes: 60, latitude: 40.8327, longitude: 14.2333,
    min_account_age_days: 1, conditions_note: "Wear running shoes: the route is about 3 km along the sea.",
    objectives: [
      o("Photograph the Fontana del Gigante", "image"),
      o("Reach the Villa Comunale gardens and write the name of one statue", "text"),
      o("Photograph the boats at Mergellina", "image"),
    ],
  }],
  ["alice", "Photography", "published", {
    title: "Galleria Umberto I details",
    presentation: "Look up and look down: the glass dome above and the zodiac mosaic below. Two photos and one small discovery.",
    mode: "standard", latitude: 40.8386, longitude: 14.2497,
    objectives: [
      o("Photograph the glass and iron dome", "image"),
      o("Find your own zodiac sign in the floor mosaic and write which one it is", "text"),
    ],
  }],
  ["alice", "Creative Challenge", "published", {
    title: "Murals of the Quartieri Spagnoli",
    presentation: "Walk the narrow streets of the Spanish Quarter, find street art that speaks to you, and answer with your own words.",
    mode: "standard", latitude: 40.8405, longitude: 14.2450,
    objectives: [
      o("Photograph a mural that you like", "image"),
      o("Write a four-line poem inspired by it", "text"),
    ],
  }],
  ["bruno", "Exploration", "draft", {
    title: "Parco Virgiliano islands",
    presentation: "From the park on the Posillipo hill you can see three islands. A draft: only Bruno can see it until he publishes it.",
    mode: "standard", latitude: 40.7955, longitude: 14.1847,
    objectives: [o("Photograph the islands from the terrace", "image")],
  }],
  ["chiara", "Puzzle", "withdrawn", {
    title: "Duomo treasure clues",
    presentation: "A puzzle around the cathedral of San Gennaro. Withdrawn: it only appears in the list with the Withdrawn filter.",
    mode: "secret_timed", duration_minutes: 30, latitude: 40.8525, longitude: 14.2597,
    objectives: [
      o("Write the date of the yearly miracle of San Gennaro in September", "text"),
      o("Photograph the cathedral facade", "image"),
    ],
  }],
];

async function seedUsers() {
  const ids = {};
  for (const u of users) {
    const existing = await pool.query("SELECT id FROM app_user WHERE lower(username) = $1", [u.username]);
    if (existing.rows.length) {
      ids[u.username] = existing.rows[0].id;
      continue;
    }
    const { rows } = await pool.query(
      `INSERT INTO app_user (username, email, password_hash, display_name, bio, preferred_area)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [u.username, u.email, await hashPassword(u.password), u.display_name, u.bio, u.preferred_area],
    );
    ids[u.username] = rows[0].id;
  }
  return ids;
}

async function seedMissions(userIds) {
  const { rows: categories } = await pool.query("SELECT id, name FROM category");
  const categoryId = Object.fromEntries(categories.map((c) => [c.name, c.id]));
  let created = 0;
  for (const [creator, category, status, m] of missions) {
    const exists = await pool.query("SELECT 1 FROM mission WHERE title = $1", [m.title]);
    if (exists.rows.length) continue;
    // One transaction per mission, so each gets its own created_at.
    await withTransaction(async (db) => {
      const id = await missionRepository.insert(db, userIds[creator], {
        min_completed_missions: 0, min_account_age_days: 0, conditions_note: "",
        ...m, category_id: categoryId[category],
      });
      await missionRepository.replaceObjectives(db, id, m.objectives);
      if (status !== "draft") await missionRepository.setStatus(db, id, status);
    });
    created++;
  }
  return created;
}

export async function seed() {
  await seedAdmin();
  const ids = await seedUsers();
  const created = await seedMissions(ids);
  console.log(`Users: ${users.map((u) => u.username).join(", ")}. Missions created: ${created}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
