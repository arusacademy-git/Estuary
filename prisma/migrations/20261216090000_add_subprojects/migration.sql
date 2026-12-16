CREATE TABLE "subprojects" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "suffix" VARCHAR(40) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subprojects_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "subprojects_project_id_fkey" FOREIGN KEY ("project_id")
        REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "subprojects_project_id_suffix_key" ON "subprojects"("project_id", "suffix");
