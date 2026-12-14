import { withTransaction, pool } from "../db/pool.js";
import { AppError } from "../http/errors.js";
import { Mission } from "../domain/Mission.js";
import { missionRepository } from "../repositories/missionRepository.js";
import { categoryRepository } from "../repositories/categoryRepository.js";
import { notificationRepository } from "../repositories/notificationRepository.js";

async function load(db, id, options) {
  const row = await missionRepository.findById(db, id, options);
  if (!row) return null;
  return Mission.fromRow(row, await missionRepository.findObjectives(db, id));
}

// R02.6: only the creator may act on a mission. Someone else's draft is not
// even admitted to exist (404); a public mission answers 403.
function assertOwner(mission, user) {
  if (!mission) throw AppError.notFound("Mission not found");
  if (mission.creatorId !== user.id) {
    if (mission.status === "draft") throw AppError.notFound("Mission not found");
    throw AppError.forbidden("Only the creator can do this");
  }
}

// The category must exist and be active when a mission is saved.
async function assertCategoryUsable(db, categoryId) {
  const category = await categoryRepository.findById(db, categoryId);
  if (!category?.active) {
    throw AppError.badRequest("Some fields are invalid", {
      fields: [{ field: "category_id", message: "Choose an active category" }],
    });
  }
}

// A list entry. Built only from columns that are public for every mission:
// the query does not even read objective descriptions, only their count (R03.4).
function toListItem(r) {
  return {
    id: r.id,
    title: r.title,
    presentation: r.presentation,
    category: { id: r.category_id, name: r.category_name },
    mode: r.mode,
    duration_minutes: r.duration_minutes,
    location: r.latitude === null ? null : { latitude: r.latitude, longitude: r.longitude },
    conditions: {
      min_completed_missions: r.min_completed_missions,
      min_account_age_days: r.min_account_age_days,
      note: r.conditions_note,
    },
    objective_count: r.objective_count,
    status: r.status,
    availability: r.availability,
    creator: { username: r.creator_username, display_name: r.creator_display_name },
    created_at: r.created_at,
  };
}

export const missionService = {
  // R02.1: a new mission always starts as a draft owned by its creator.
  async create(user, data) {
    const id = await withTransaction(async (db) => {
      await assertCategoryUsable(db, data.category_id);
      const missionId = await missionRepository.insert(db, user.id, data);
      await missionRepository.replaceObjectives(db, missionId, data.objectives);
      return missionId;
    });
    return (await load(pool, id)).ownerView();
  },

  // Creator: full view. Everyone else: the public summary, and only for
  // published or withdrawn missions of active creators (R03.4, R03.6).
  // Both include the viewer's availability status (R03.3).
  async get(viewer, id) {
    const mission = await load(pool, id);
    if (!mission) throw AppError.notFound("Mission not found");
    const isOwner = viewer && mission.creatorId === viewer.id;
    if (!isOwner && (mission.status === "draft" || !mission.creator.active)) {
      throw AppError.notFound("Mission not found");
    }
    const availability = await missionRepository.availabilityFor(id, viewer?.id ?? null);
    const view = isOwner ? mission.ownerView() : mission.publicSummary();
    return { ...view, availability };
  },

  // R03.1–R03.4: one page of the public list, with the viewer's status.
  async list(viewer, { q, category, mode, status, page, pageSize }) {
    const { rows, total } = await missionRepository.listPublic({
      viewerId: viewer?.id ?? null,
      q,
      categoryId: category ?? null,
      mode: mode ?? null,
      status: status ?? null,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return {
      missions: rows.map(toListItem),
      page,
      page_size: pageSize,
      total,
      total_pages: Math.ceil(total / pageSize),
    };
  },

  // R03.5
  async map(bbox) {
    const rows = await missionRepository.listForMap(bbox);
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      mode: r.mode,
      category: r.category_name,
      location: { latitude: r.latitude, longitude: r.longitude },
    }));
  },

  // R02.3 + R02.4: the row lock (FOR UPDATE) makes the "not yet accepted"
  // check and the update happen as one step. An acceptance running at the
  // same moment waits for this transaction, or this one waits for it and
  // then sees acceptance_count > 0 and refuses.
  async update(user, id, data) {
    await withTransaction(async (db) => {
      const mission = await load(db, id, { forUpdate: true });
      assertOwner(mission, user);
      mission.assertEditable();
      await assertCategoryUsable(db, data.category_id);
      await missionRepository.update(db, id, data);
      await missionRepository.replaceObjectives(db, id, data.objectives);
    });
    return (await load(pool, id)).ownerView();
  },

  async remove(user, id) {
    await withTransaction(async (db) => {
      const mission = await load(db, id, { forUpdate: true });
      assertOwner(mission, user);
      mission.assertDeletable();
      await missionRepository.remove(db, id);
    });
  },

  async publish(user, id) {
    await withTransaction(async (db) => {
      const mission = await load(db, id, { forUpdate: true });
      assertOwner(mission, user);
      mission.publish();
      await missionRepository.setStatus(db, id, mission.status);
    });
    return (await load(pool, id)).ownerView();
  },

  // R02.7: withdrawal stops new acceptances; active participants continue
  // and are notified, in the same transaction (NFR-6).
  async withdraw(user, id) {
    await withTransaction(async (db) => {
      const mission = await load(db, id, { forUpdate: true });
      assertOwner(mission, user);
      mission.withdraw();
      await missionRepository.setStatus(db, id, mission.status);
      const participants = await missionRepository.activeParticipantIds(db, id);
      await notificationRepository.createMany(db, participants, "mission_withdrawn", {
        mission_id: id,
        mission_title: mission.title,
      });
    });
    return (await load(pool, id)).ownerView();
  },

  // R02.5: the creator sees exactly what the public will see.
  async preview(user, id) {
    const mission = await load(pool, id);
    assertOwner(mission, user);
    return mission.publicSummary();
  },

  listMine(user) {
    return missionRepository.listByCreator(user.id);
  },
};
