"use client";

import { useEffect, useState } from "react";

import {
  readAdminSettings,
  type AdminProgramme,
} from "@/features/administration/admin-settings";

export function useProjectManagerDirectory() {
  const [projects, setProjects] = useState(() => readAdminSettings().programmes);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/administration/programmes?routing=1", {
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const { data } = await response.json() as { data?: AdminProgramme[] };
      if (Array.isArray(data) && !controller.signal.aborted) setProjects(data);
    }).catch(() => {
      // The server verifies assignments at submission.
    });
    return () => controller.abort();
  }, []);

  return projects.filter((project) => project.active);
}

export function projectManagersFor(projects: AdminProgramme[], projectCodes: string[]) {
  const managers = new Map<string, { id: string; name: string }>();
  for (const code of projectCodes) {
    const normalized = code.trim().toUpperCase();
    const project = projects.find((item) => item.code.toUpperCase() === normalized);
    if (!project?.managerId) return [];
    managers.set(project.managerId, {
      id: project.managerId,
      name: project.managerName || "Assigned Project Manager",
    });
  }
  return [...managers.values()];
}
