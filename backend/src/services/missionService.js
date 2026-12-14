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
  async get(viewer, id) {
    const mission = await load(pool, id);
    if (!mission) throw AppError.notFound("Mission not found");
    if (viewer && mission.creatorId === viewer.id) return mission.ownerView();
    if (mission.status === "draft" || !mission.creator.active) {
      throw AppError.notFound("Mission not found");
    }
    return mission.publicSummary();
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
