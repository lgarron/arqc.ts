import { PrintableShellCommand } from "printable-shell-command";
import { arqcCommand } from "./arqcCommand.ts";

interface CommonBackupActivityJSONFields {
  // Note: `"aborted"` may still be `false` for an aborted activity when the post-backup script is running.
  aborted: boolean;
  activityLogPath: string;
  backupPlanDbId: number;
  backupSetUUID: string;
  countOfBytes: number;
  countOfBytesUploaded: number;
  countOfFiles: number;
  countOfFilesUploaded: number;
  createdTime: number;
  dataVersion: number;
  errorCount: number;
  finishedTime: number;
  subType: "backup" | "retention" | unknown;
  type: "backup" | unknown;
  updatedTime: number;
  uuid: string;
}
export interface InProgressBackupActivityJSON
  extends CommonBackupActivityJSONFields {
  // We'd use `Exclude<string, "Idle">`, but that is currently treated as `string` in TypeScript
  message: string;
}

const FINISHED_MESSAGES = ["Idle", "Cleaning up"] as const;

export interface FinishedBackupActivityJSON
  extends CommonBackupActivityJSONFields {
  message: "Idle" | "Cleaning up";
  abortReason?: string;
  totalBytes: 0;
  totalFiles: 0;
}

// Note: this should be `|` rather than `&`, but this is `&` due to TypeScript
// limitations. See:
//
// - https://github.com/microsoft/TypeScript/issues/55239#issuecomment-1662572540
// - https://github.com/microsoft/TypeScript/issues/4196
//
// This means that `if (backupActivityJSON.message === "Idle")` unfortunately
// cannot type narrow the type of backupActivityJSON from `BackupActivityJSON`
// to `FinishedBackupActivityJSON` inside the `if` block where the condition is
// true. We provide the `backupActivityJSONAsFinished(…)` function for this.
export type BackupActivityJSON = InProgressBackupActivityJSON &
  FinishedBackupActivityJSON;

// Applies a heuristic to return `FinishedBackupActivityJSON` if and only if the backup has finished.
// Current heuristic: check if the `"message"` field is `"Idle"`.
export function backupActivityJSONAsFinished(
  backupActivityJSON: BackupActivityJSON,
): FinishedBackupActivityJSON | null {
  if (
    backupActivityJSON.type !== "backup" ||
    backupActivityJSON.subType !== "backup"
  ) {
    return null;
  }
  if (FINISHED_MESSAGES.includes(backupActivityJSON.message)) {
    return backupActivityJSON as FinishedBackupActivityJSON;
  }
  return null;
}

export interface ArqBackupPlanConfig {
  backupSetUUID: string;
  name?: string;
  storageLocation?: string;
}

export class ArqBackupPlan {
  public config: ArqBackupPlanConfig; // Moved automatically for erasable syntax.

  constructor(config: ArqBackupPlanConfig) {
    this.config = config;
  }

  #simpleCommand(commandName: string): PrintableShellCommand {
    return new PrintableShellCommand(arqcCommand.path, [
      commandName,
      this.config.backupSetUUID,
    ]);
  }

  async latestBackupActivityJSON(): Promise<BackupActivityJSON> {
    return await this.#simpleCommand("latestBackupActivityJSON").json();
  }

  async latestBackupActivityLog(): Promise<string> {
    return await this.#simpleCommand("latestBackupActivityLog").text();
  }

  async wasLatestBackupSuccessful(): Promise<boolean> {
    const json = await this.latestBackupActivityJSON();
    return json.errorCount === 0 && !json.aborted;
  }

  async start() {
    await this.#simpleCommand("startBackupPlan").shellOut();
  }

  async stop() {
    await this.#simpleCommand("stopBackupPlan").shellOut();
  }
}
