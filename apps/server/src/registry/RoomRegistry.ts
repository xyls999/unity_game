import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "@echoes/shared";

/** Minimal structural view the registry needs of a registered room. */
export interface CodeRoom {
  roomId: string;
  code: string;
  /** Room instance, retained so tests/ops can read authoritative state. */
  room: unknown;
}

/**
 * Maps 6-letter room codes to their rooms. Process-local for the network
 * base; a shared presence backend would replace this in a multi-process
 * deployment (reserved extension point).
 */
export class RoomRegistry {
  private readonly byCode = new Map<string, CodeRoom>();

  register(room: CodeRoom): void {
    this.byCode.set(room.code, room);
  }

  unregister(code: string): void {
    this.byCode.delete(code);
  }

  get(code: string): CodeRoom | undefined {
    return this.byCode.get(code);
  }

  values(): CodeRoom[] {
    return [...this.byCode.values()];
  }

  generateCode(): string {
    let code = "";
    do {
      code = Array.from({ length: ROOM_CODE_LENGTH }, () => {
        return ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }).join("");
    } while (this.byCode.has(code));
    return code;
  }
}

/** Process-wide registry used by the bootstrap and in-process tests. */
export const globalRegistry = new RoomRegistry();
