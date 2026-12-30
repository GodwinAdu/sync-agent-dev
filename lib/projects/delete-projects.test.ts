import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import Project from "@/lib/models/project";
import { deleteProjects, PROJECT_DATA } from "./delete-projects";

const owner = "65f0000000000000000000aa";
const id = "65f000000000000000000001";

function setup(found: string[]) {
  const steps: string[] = [];
  const find = vi.spyOn(Project, "find").mockReturnValue({ select: () => ({ lean: async () => found.map((_id) => ({ _id })) }) } as any);
  vi.spyOn(Project, "updateMany").mockImplementation((async () => { steps.push("disable"); }) as any);
  vi.spyOn(Project, "deleteMany").mockImplementation((async () => { steps.push("project"); }) as any);
  for (const model of PROJECT_DATA) {
    vi.spyOn(model as any, "deleteMany").mockImplementation((async (filter: any) => {
      expect(filter).toEqual({ projectId: { $in: found } });
      steps.push("data");
    }) as any);
  }
  return { steps, find };
}

describe("deleteProjects", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it("deletes the saved data between disabling the project and deleting it", async () => {
    const { steps, find } = setup([id]);
    expect(await deleteProjects(owner, id)).toBe(1);
    expect(find).toHaveBeenCalledWith({ userId: owner, _id: id });
    expect(steps).toEqual(["disable", ...PROJECT_DATA.map(() => "data"), "project"]);
  });

  it("does nothing for a project the user doesn't own", async () => {
    const { steps } = setup([]);
    expect(await deleteProjects(owner, id)).toBe(0);
    expect(steps).toEqual([]);
  });

  it("covers every model that has a projectId", async () => {
    const dir = path.resolve("lib/models");
    for (const file of fs.readdirSync(dir).filter((f) => !f.includes(".test."))) await import(path.join(dir, file));
    const withProject = Object.values(mongoose.models).filter((m) => m.schema.path("projectId")).map((m) => m.modelName);
    expect(PROJECT_DATA.map((m: any) => m.modelName).sort()).toEqual(withProject.sort());
  });
});
