ALTER TABLE "battle_matches" ADD COLUMN "roomCode" TEXT;
CREATE UNIQUE INDEX "battle_matches_roomCode_key" ON "battle_matches"("roomCode");
