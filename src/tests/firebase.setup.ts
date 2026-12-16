import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import * as fs from "fs";

/**
 * Creates a test environment on the Firestore emulator. Test files run in parallel and clear their project,
 * so every file needs its own `projectId`.
 */
export async function setupTestEnvironment(projectId: string): Promise<RulesTestEnvironment> {
  try {
    return await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: fs.readFileSync("firebase/firestore-test.rules", "utf8"),
      },
    });
  } catch (cause) {
    throw new Error("Firestore emulator is not available, use `pnpm test:once`", { cause });
  }
}
