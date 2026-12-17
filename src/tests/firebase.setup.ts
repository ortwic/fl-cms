import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import * as fs from "fs";

export async function setupTestEnvironment(projectId: string): Promise<RulesTestEnvironment> {
  try {
    const testEnv = await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: fs.readFileSync("firebase/firestore-test.rules", "utf8"),
      },
    });
    
    return testEnv;
  } catch (cause) {
    throw new Error("Firestore emulator is not running, use `pnpm test:once`", { cause });
  }
}
