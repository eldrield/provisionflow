-- CreateIndex
CREATE INDEX "Request_status_dueDate_idx" ON "Request"("status", "dueDate");

-- CreateIndex
CREATE INDEX "UnresolvedAsset_tag_idx" ON "UnresolvedAsset"("tag");
